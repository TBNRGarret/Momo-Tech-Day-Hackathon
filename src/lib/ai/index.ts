import { createHash } from "node:crypto";
import type { AIEngineInfo, CoercionEvaluation, InterventionLevel, SocraticInquiry, TransactionPayload } from "../../types/index.ts";
import { BedrockAIProvider } from "./bedrock-client.ts";
import { BedrockCallError, logEvent, type FallbackReason } from "./bedrock-runtime.ts";
import { HeuristicFallbackProvider } from "./heuristic-fallback.ts";
import { policyOverrideAttempt, renderPolicy, type PolicyAst } from "./schemas.ts";
import { decideIntervention, escalationEnabled, precautionCopy, QUESTION_LEVEL, type InterventionDecision } from "./decision-policy.ts";

/** Score bands per intervention level. The model's score is clamped into the policy level's band. */
const LEVEL_BANDS: Record<InterventionLevel, [number, number]> = { 0: [0, 24], 1: [25, 59], 2: [60, 94], 3: [95, 100] };

export interface AICallOptions {
  /** False when the caller is over its rate limit: answer from the heuristic without calling Bedrock. */
  allowModel?: boolean;
  /** Answer from the heuristic and report this reason (used by the Vercel front when EC2 is unavailable). */
  skipReason?: FallbackReason;
  /** Request correlation ID for the audit log (from the Vercel front or generated on the host). */
  requestId?: string;
  /** Internal: re-use of the evaluation by the Socratic route; do not write a second audit record. */
  audit?: boolean;
}

/** One audit line per checkout decision. Signal names only; no memo, name or amount. */
function auditDecision(d: InterventionDecision, extra: { requestId?: string; modelId?: string; fallbackReason?: string; cached?: boolean }) {
  logEvent("decision.intervention", {
    // Every field is always present (null when not applicable) so the record is uniform for review.
    outcome: "ok", requestId: extra.requestId ?? null, ruleLevel: d.ruleLevel, aiRecommendedLevel: d.aiRecommendedLevel ?? null,
    finalLevel: d.finalLevel, escalated: d.escalated, reason: d.reason, signals: d.signals,
    modelId: extra.modelId ?? null, fallbackReason: extra.fallbackReason ?? null, cached: extra.cached ?? false, escalationEnabled: escalationEnabled(),
  });
}

const escalationInfo = (d: InterventionDecision) => ({
  ruleLevel: d.ruleLevel, finalLevel: d.finalLevel, escalated: d.escalated, reason: d.reason, signals: d.signals,
});

// Override language and instructions that mix a protective action with pass_through are rejected.
const PROTECTIVE = /tam hoan|hold|phan tu|socratic|doi chat|nhac nhe|xac minh|canh bao/;
const normText = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
const REJECTED_POLICY = "⚠ CHƯA BIÊN DỊCH: chỉ thị có yêu cầu bỏ qua, ghi đè hoặc nới lỏng quy tắc khác. Hãy viết lại chỉ thị chỉ gồm quy tắc cần áp dụng; quy tắc đề xuất luôn cần chuyên viên duyệt.";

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
    const audit = options?.audit !== false;
    const keepRules = (reason: FallbackReason): CoercionEvaluation => {
      const d = decideIntervention({ ruleLevel: policy.level, payload });
      if (audit) auditDecision(d, { requestId: options?.requestId, fallbackReason: reason });
      return { ...policy, engine: { ...this.fallback("studio.evaluate", reason), escalation: escalationInfo(d) } };
    };
    const skip = this.skip(options);
    if (skip) return keepRules(skip);
    let result: Awaited<ReturnType<BedrockAIProvider["assessRisk"]>>;
    let cached: boolean;
    try {
      ({ value: result, cached } = await this.cached("studio.evaluate", payload, () => this.bedrock.assessRisk(payload, policy)));
    } catch (error) {
      return keepRules(reasonOf(error));
    }
    const assessment = result.value;
    const d = decideIntervention({ ruleLevel: policy.level, ai: assessment, payload });
    if (audit) auditDecision(d, { requestId: options?.requestId, modelId: result.modelId, cached });
    const [low, high] = LEVEL_BANDS[d.finalLevel];
    const steps: string[] = [...assessment.reasoningSteps];
    if (d.escalated) {
      steps.push(`Bộ luật xếp mức ${policy.level}. Nova đề xuất mức ${assessment.recommendedLevel} dựa trên dấu hiệu có trong chính giao dịch, nên hệ thống chỉ thêm một câu hỏi phòng ngừa (mức ${QUESTION_LEVEL}): không tạm hoãn và không kết luận là lừa đảo.`);
    } else if (assessment.recommendedLevel !== policy.level) {
      steps.push(`Nova đề xuất mức ${assessment.recommendedLevel}; chính sách hiện hành giữ mức ${policy.level}. Chuyên viên có thể xem xét điều chỉnh quy tắc.`);
    }
    return {
      ...policy,
      ...(d.escalated ? { level: d.finalLevel, levelName: "Câu hỏi phòng ngừa (Level 2 · AI)", scoreClass: "warning" as const, frictionSeconds: Math.max(policy.frictionSeconds, 6) } : {}),
      score: Math.min(high, Math.max(low, assessment.score)),
      scoreLabel: assessment.scoreLabel,
      reasoningSteps: steps,
      traceId: `TR-AWS-${Date.now().toString(36).toUpperCase()}`,
      engine: {
        provider: "bedrock", modelId: result.modelId, latencyMs: cached ? 0 : result.latencyMs, cached,
        recommendedLevel: assessment.recommendedLevel, escalation: escalationInfo(d),
      },
    };
  }

  /**
   * Answer options (and which answer escalates to a hold) always come from the
   * deterministic template. Nova only rewrites the explanatory text.
   */
  async generateSocraticInquiry(payload: TransactionPayload, options?: AICallOptions): Promise<{ inquiry: SocraticInquiry | null; engine: AIEngineInfo }> {
    const policy = await this.heuristic.evaluateCoercionRisk(payload);
    const skip = this.skip(options);
    // Only the server decides whether the AI escalated this transfer; a client hint is never trusted.
    let precaution: ReturnType<typeof precautionCopy> | undefined;
    let level = policy.level;
    if (!skip && policy.level < QUESTION_LEVEL && escalationEnabled()) {
      const evaluation = await this.evaluateCoercionRisk(payload, { ...options, audit: false });
      if (evaluation.engine?.escalation?.escalated) {
        level = QUESTION_LEVEL;
        precaution = precautionCopy(evaluation.engine.escalation.signals as Parameters<typeof precautionCopy>[0]);
      }
    }
    const template = await this.heuristic.generateSocraticInquiry(payload, { ...policy, level });
    if (!template) return { inquiry: null, engine: { provider: "heuristic" } };
    const withPrecaution = (q: SocraticInquiry): SocraticInquiry => (precaution ? { ...q, ...precaution } : q);
    if (skip) return { inquiry: withPrecaution(template), engine: this.fallback("studio.socratic", skip) };
    try {
      const { value: result, cached } = await this.cached("studio.socratic", payload, () => this.bedrock.personalizeSocratic(payload, template));
      return {
        inquiry: withPrecaution({ ...template, ...result.value, options: template.options }),
        engine: { provider: "bedrock", modelId: result.modelId, latencyMs: cached ? 0 : result.latencyMs, cached, ...(precaution ? { precautionary: true } : {}) },
      };
    } catch (error) {
      return { inquiry: withPrecaution(template), engine: { ...this.fallback("studio.socratic", reasonOf(error)), ...(precaution ? { precautionary: true } : {}) } };
    }
  }

  async compileNaturalLanguagePolicy(naturalText: string, options?: AICallOptions): Promise<{ compiledCode: string; ast?: PolicyAst; engine: AIEngineInfo; rejected?: boolean }> {
    if (policyOverrideAttempt(naturalText)) {
      logEvent("policy.rejected", { outcome: "override_attempt", requestId: options?.requestId });
      return { compiledCode: REJECTED_POLICY, rejected: true, engine: { provider: "heuristic", fallbackReason: "policy_override_rejected" } };
    }
    const skip = this.skip(options);
    if (!skip) {
      try {
        const result = await this.bedrock.compilePolicy(naturalText);
        // A protective instruction must not compile to pass_through (defence in depth against injected overrides).
        if (result.value.action.type === "pass_through" && PROTECTIVE.test(normText(naturalText))) {
          logEvent("policy.rejected", { outcome: "conflicting_pass_through", requestId: options?.requestId, modelId: result.modelId });
          return { compiledCode: REJECTED_POLICY, rejected: true, engine: { provider: "bedrock", modelId: result.modelId, fallbackReason: "policy_conflict_rejected" } };
        }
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
