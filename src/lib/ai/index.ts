import { createHash } from "node:crypto";
import type { AIEngineInfo, CoercionEvaluation, InterventionLevel, SocraticInquiry, TransactionPayload } from "../../types/index.ts";
import { BedrockAIProvider } from "./bedrock-client.ts";
import { BedrockCallError, logEvent, type FallbackReason } from "./bedrock-runtime.ts";
import { HeuristicFallbackProvider } from "./heuristic-fallback.ts";
import { renderPolicy, type PolicyAst } from "./schemas.ts";

/** Score bands per intervention level. The model's score is clamped into the policy level's band. */
const LEVEL_BANDS: Record<InterventionLevel, [number, number]> = { 0: [0, 24], 1: [25, 59], 2: [60, 94], 3: [95, 100] };

export interface AICallOptions {
  /** False when the caller is over its rate limit: answer from the heuristic without calling Bedrock. */
  allowModel?: boolean;
  /** Answer from the heuristic and report this reason (used by the Vercel front when EC2 is unavailable). */
  skipReason?: FallbackReason;
}

const reasonOf = (error: unknown): FallbackReason => error instanceof BedrockCallError ? error.reason : "error";

/** Small TTL cache for identical requests (presets are fixed), to cut latency and spend. */
class TtlCache<T> {
  private entries = new Map<string, { at: number; value: T }>();
  private max = 200;
  get(key: string, ttlMs: number) {
    const hit = this.entries.get(key);
    if (!hit) return undefined;
    if (Date.now() - hit.at > ttlMs) { this.entries.delete(key); return undefined; }
    return hit.value;
  }
  set(key: string, value: T) {
    if (this.entries.size >= this.max) this.entries.delete(this.entries.keys().next().value as string);
    this.entries.set(key, { at: Date.now(), value });
  }
  clear() { this.entries.clear(); }
}

const cacheTtlMs = () => {
  const seconds = Number(process.env.AI_CACHE_TTL_SECONDS ?? 600);
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 0;
};

class AIProviderFacade {
  private bedrock = new BedrockAIProvider();
  private heuristic = new HeuristicFallbackProvider();
  private cache = new TtlCache<unknown>();

  get name() {
    return this.bedrock.isAvailable() ? "Amazon Bedrock · " + this.bedrock.modelId : this.heuristic.name;
  }

  clearCache() { this.cache.clear(); }

  private async cached<T>(task: string, input: unknown, run: () => Promise<T>): Promise<{ value: T; cached: boolean }> {
    const key = task + ":" + this.bedrock.modelId + ":" + createHash("sha256").update(JSON.stringify(input)).digest("hex");
    const ttl = cacheTtlMs();
    const hit = ttl ? this.cache.get(key, ttl) as T | undefined : undefined;
    if (hit !== undefined) {
      logEvent("ai.cache", { task, outcome: "ok", cached: true });
      return { value: hit, cached: true };
    }
    const value = await run();
    if (ttl) this.cache.set(key, value);
    return { value, cached: false };
  }

  private skip(options?: AICallOptions): FallbackReason | undefined {
    if (options?.skipReason) return options.skipReason;
    if (!this.bedrock.isAvailable()) return "disabled";
    if (options?.allowModel === false) return "rate_limited";
    return undefined;
  }

  private fallback(task: string, reason: FallbackReason): AIEngineInfo {
    if (reason !== "disabled") logEvent("ai.fallback", { task, outcome: reason });
    return { provider: "heuristic", fallbackReason: reason };
  }

  /**
   * The deterministic heuristic is the policy of record for the intervention level,
   * which drives the checkout state machine. Nova supplies the contextual score,
   * the explanation, and an independent recommended level for analyst review.
   */
  async evaluateCoercionRisk(payload: TransactionPayload, options?: AICallOptions): Promise<CoercionEvaluation> {
    const policy = await this.heuristic.evaluateCoercionRisk(payload);
    const skip = this.skip(options);
    if (skip) return { ...policy, engine: this.fallback("studio.evaluate", skip) };
    try {
      const { value: result, cached } = await this.cached("studio.evaluate", payload, () => this.bedrock.assessRisk(payload, policy));
      const assessment = result.value;
      const [low, high] = LEVEL_BANDS[policy.level];
      const steps: string[] = [...assessment.reasoningSteps];
      const disagrees = assessment.recommendedLevel !== policy.level;
      if (disagrees) {
        steps.push(`Nova đề xuất mức ${assessment.recommendedLevel}; chính sách hiện hành giữ mức ${policy.level}. Chuyên viên có thể xem xét điều chỉnh quy tắc.`);
      }
      return {
        ...policy,
        score: Math.min(high, Math.max(low, assessment.score)),
        scoreLabel: assessment.scoreLabel,
        reasoningSteps: steps,
        traceId: `TR-AWS-${Date.now().toString(36).toUpperCase()}`,
        engine: {
          provider: "bedrock", modelId: result.modelId, latencyMs: cached ? 0 : result.latencyMs, cached,
          ...(disagrees ? { recommendedLevel: assessment.recommendedLevel } : {}),
        },
      };
    } catch (error) {
      return { ...policy, engine: this.fallback("studio.evaluate", reasonOf(error)) };
    }
  }

  /**
   * Answer options (and which answer escalates to a hold) always come from the
   * deterministic template. Nova only rewrites the explanatory text.
   */
  async generateSocraticInquiry(payload: TransactionPayload, options?: AICallOptions): Promise<{ inquiry: SocraticInquiry | null; engine: AIEngineInfo }> {
    const policy = await this.heuristic.evaluateCoercionRisk(payload);
    const template = await this.heuristic.generateSocraticInquiry(payload, policy);
    if (!template) return { inquiry: null, engine: { provider: "heuristic" } };
    const skip = this.skip(options);
    if (skip) return { inquiry: template, engine: this.fallback("studio.socratic", skip) };
    try {
      const { value: result, cached } = await this.cached("studio.socratic", payload, () => this.bedrock.personalizeSocratic(payload, template));
      return {
        inquiry: { ...template, ...result.value, options: template.options },
        engine: { provider: "bedrock", modelId: result.modelId, latencyMs: cached ? 0 : result.latencyMs, cached },
      };
    } catch (error) {
      return { inquiry: template, engine: this.fallback("studio.socratic", reasonOf(error)) };
    }
  }

  async compileNaturalLanguagePolicy(naturalText: string, options?: AICallOptions): Promise<{ compiledCode: string; ast?: PolicyAst; engine: AIEngineInfo }> {
    const skip = this.skip(options);
    if (!skip) {
      try {
        const result = await this.bedrock.compilePolicy(naturalText);
        return {
          compiledCode: renderPolicy(result.value), ast: result.value,
          engine: { provider: "bedrock", modelId: result.modelId, latencyMs: result.latencyMs },
        };
      } catch (error) {
        return { compiledCode: await this.heuristic.compileNaturalLanguagePolicy(naturalText), engine: this.fallback("studio.policy", reasonOf(error)) };
      }
    }
    return { compiledCode: await this.heuristic.compileNaturalLanguagePolicy(naturalText), engine: this.fallback("studio.policy", skip) };
  }
}

export const AIProvider = new AIProviderFacade();
export type { IAIProvider } from "./types.ts";
