/**
 * Shared Amazon Bedrock Converse runtime.
 *
 * Credentials come from the AWS SDK default provider chain. On EC2 that is the
 * instance role (IMDS), so no static keys are needed or expected.
 * Every call is bounded by a deadline, validated against a caller-supplied
 * schema, retried once on invalid output, and logged as one JSON line with
 * token usage and an estimated cost. Prompts and model text are never logged.
 */

import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";

export const DEFAULT_MODEL_ID = "us.amazon.nova-lite-v1:0";

export type FallbackReason =
  | "disabled" | "rate_limited" | "budget" | "circuit_open" | "busy" | "upstream"
  | "timeout" | "auth" | "throttled" | "invalid_output" | "error";

export class OutputValidationError extends Error {
  name = "OutputValidationError";
}

export class BedrockCallError extends Error {
  name = "BedrockCallError";
  reason: FallbackReason;
  constructor(reason: FallbackReason, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.reason = reason;
  }
}

const positive = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export function bedrockConfig() {
  const provider = process.env.AI_PROVIDER?.trim().toLowerCase();
  return {
    // AI_PROVIDER=bedrock enables the instance-role path. Without it, static keys keep the old local-dev behaviour.
    enabled: provider ? provider === "bedrock" : Boolean(process.env.AWS_ACCESS_KEY_ID),
    region: process.env.AWS_REGION?.trim() || "us-east-1",
    modelId: process.env.BEDROCK_MODEL_ID?.trim() || DEFAULT_MODEL_ID,
    timeoutMs: positive(process.env.BEDROCK_TIMEOUT_MS, 8000),
    dailyTokenBudget: positive(process.env.BEDROCK_DAILY_TOKEN_BUDGET, 500_000),
    hourlyTokenBudget: positive(process.env.BEDROCK_HOURLY_TOKEN_BUDGET, 100_000),
    // Optional USD cap per UTC day, computed from the configured prices. Unset = no cost cap.
    dailyCostBudgetUsd: positive(process.env.BEDROCK_DAILY_COST_BUDGET_USD, Infinity),
    maxConcurrency: positive(process.env.BEDROCK_MAX_CONCURRENCY, 3),
    queueWaitMs: positive(process.env.BEDROCK_QUEUE_WAIT_MS, 2000),
    usageFile: process.env.BEDROCK_USAGE_FILE?.trim() || undefined,
    priceInputPer1k: positive(process.env.BEDROCK_PRICE_INPUT_PER_1K, 0.00006),
    priceOutputPer1k: positive(process.env.BEDROCK_PRICE_OUTPUT_PER_1K, 0.00024),
  };
}

let cachedClient: { region: string; client: BedrockRuntimeClient } | undefined;
function client(region: string) {
  if (cachedClient?.region !== region) {
    // SDK retries throttling and 5xx with backoff; the caller deadline bounds total time.
    // Those transport retries return no usage, so they consume no tokens.
    cachedClient = { region, client: new BedrockRuntimeClient({ region, maxAttempts: 3 }) };
  }
  return cachedClient.client;
}

// ---------- Token usage (UTC day and hour), optionally persisted to a small JSON file ----------

const usage = { day: "", hour: "", tokensDay: 0, tokensHour: 0, costUsd: 0, calls: 0 };
let usageLoaded = false;
let persistWarned = false;
let circuitOpenUntil = 0;

function loadUsage(file: string | undefined) {
  usageLoaded = true;
  if (!file) return;
  try {
    const saved = JSON.parse(readFileSync(file, "utf8"));
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
    if (typeof saved?.day === "string" && typeof saved?.hour === "string") {
      Object.assign(usage, {
        day: saved.day, hour: saved.hour, tokensDay: num(saved.tokensDay), tokensHour: num(saved.tokensHour),
        costUsd: num(saved.costUsd), calls: num(saved.calls),
      });
    }
  } catch {
    // Missing or corrupt file: start from zero.
  }
}

function saveUsage(file: string | undefined) {
  if (!file) return;
  try {
    // Atomic replace, so a crash mid-write never leaves a truncated file.
    const tmp = file + ".tmp";
    writeFileSync(tmp, JSON.stringify(usage));
    renameSync(tmp, file);
  } catch (error) {
    if (!persistWarned) logEvent("bedrock.usage_persist", { outcome: "error", errorName: (error as Error)?.name });
    persistWarned = true;
  }
}

function rollUsage() {
  if (!usageLoaded) loadUsage(bedrockConfig().usageFile);
  const iso = new Date().toISOString();
  const day = iso.slice(0, 10);
  const hour = iso.slice(0, 13);
  if (usage.day !== day) Object.assign(usage, { day, tokensDay: 0, costUsd: 0, calls: 0 });
  if (usage.hour !== hour) Object.assign(usage, { hour, tokensHour: 0 });
}

export function bedrockUsageToday() {
  rollUsage();
  return {
    day: usage.day, tokens: usage.tokensDay, tokensThisHour: usage.tokensHour,
    costUsd: usage.costUsd, calls: usage.calls, inFlight, circuitOpen: Date.now() < circuitOpenUntil,
  };
}

// ---------- Concurrency limit for in-flight Converse calls ----------

let inFlight = 0;
const waiters: Array<() => void> = [];

function acquireSlot(max: number, waitMs: number) {
  if (inFlight < max) {
    inFlight++;
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    const grant = () => { clearTimeout(timer); resolve(); };
    const timer = setTimeout(() => {
      const index = waiters.indexOf(grant);
      if (index >= 0) waiters.splice(index, 1);
      reject(new BedrockCallError("busy", "Too many Bedrock calls in flight."));
    }, waitMs);
    waiters.push(grant);
  });
}

function releaseSlot() {
  const next = waiters.shift();
  // Hand the slot straight to the next waiter; otherwise free it.
  if (next) next();
  else inFlight--;
}

export function resetBedrockStateForTests() {
  Object.assign(usage, { day: "", hour: "", tokensDay: 0, tokensHour: 0, costUsd: 0, calls: 0 });
  usageLoaded = false;
  persistWarned = false;
  circuitOpenUntil = 0;
  cachedClient = undefined;
  inFlight = 0;
  waiters.length = 0;
}

export function logEvent(event: string, fields: Record<string, unknown>) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), level: fields.outcome && fields.outcome !== "ok" ? "warn" : "info", event, ...fields }));
}

const AUTH_ERRORS = new Set([
  "CredentialsProviderError", "UnrecognizedClientException", "ExpiredTokenException",
  "InvalidSignatureException", "AccessDeniedException", "UnauthorizedException",
]);
const THROTTLE_ERRORS = new Set(["ThrottlingException", "ServiceQuotaExceededException", "TooManyRequestsException"]);

function classify(error: unknown, signal: AbortSignal): FallbackReason {
  const name = (error as { name?: string })?.name ?? "";
  if (signal.aborted || name === "AbortError" || name === "TimeoutError") return "timeout";
  if (AUTH_ERRORS.has(name)) return "auth";
  if (THROTTLE_ERRORS.has(name)) return "throttled";
  return "error";
}

/** Extracts the first JSON object from model text, tolerating code fences and prose around it. */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new OutputValidationError("Model output contains no JSON object.");
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new OutputValidationError("Model output is not valid JSON.");
  }
}

export interface ConverseJsonOptions<T> {
  task: string;
  system: string;
  user: string;
  validate: (value: unknown) => T;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  /** Attempts for invalid output. Transport retries are handled by the SDK. */
  attempts?: number;
}

export interface ConverseJsonResult<T> {
  value: T;
  modelId: string;
  latencyMs: number;
  attempts: number;
  usage: { inputTokens: number; outputTokens: number; totalTokens: number };
}

export async function converseJson<T>(options: ConverseJsonOptions<T>): Promise<ConverseJsonResult<T>> {
  const cfg = bedrockConfig();
  const base = { task: options.task, modelId: cfg.modelId, region: cfg.region };
  if (!cfg.enabled) throw new BedrockCallError("disabled", "Bedrock is not enabled.");
  if (Date.now() < circuitOpenUntil) throw new BedrockCallError("circuit_open", "Bedrock paused after an authentication error.");
  const overBudget = () => {
    rollUsage();
    return usage.tokensDay >= cfg.dailyTokenBudget || usage.tokensHour >= cfg.hourlyTokenBudget || usage.costUsd >= cfg.dailyCostBudgetUsd;
  };
  const budgetError = (attempt: number) => {
    logEvent("bedrock.converse", { ...base, attempt, outcome: "budget", tokensToday: usage.tokensDay, tokensThisHour: usage.tokensHour });
    return new BedrockCallError("budget", "Bedrock token budget reached.");
  };
  if (overBudget()) throw budgetError(1);

  const started = Date.now();
  try {
    await acquireSlot(cfg.maxConcurrency, cfg.queueWaitMs);
  } catch (error) {
    logEvent("bedrock.converse", { ...base, outcome: "busy", inFlight, waitedMs: Date.now() - started });
    throw error;
  }
  try {
    return await converseAttempts(options, cfg, base, started, overBudget, budgetError);
  } finally {
    releaseSlot();
  }
}

async function converseAttempts<T>(
  options: ConverseJsonOptions<T>, cfg: ReturnType<typeof bedrockConfig>, base: Record<string, unknown>,
  started: number, overBudget: () => boolean, budgetError: (attempt: number) => BedrockCallError,
): Promise<ConverseJsonResult<T>> {
  const deadline = AbortSignal.timeout(options.timeoutMs ?? cfg.timeoutMs);
  const signal = options.signal ? AbortSignal.any([options.signal, deadline]) : deadline;
  const attempts = options.attempts ?? 2;
  let lastError: BedrockCallError | undefined;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    // Every attempt, including the validation retry, must fit in the remaining budget.
    if (attempt > 1 && overBudget()) throw budgetError(attempt);
    const attemptStart = Date.now();
    let response;
    try {
      response = await client(cfg.region).send(new ConverseCommand({
        modelId: cfg.modelId,
        system: [{ text: options.system }],
        messages: [{ role: "user", content: [{ text: options.user }] }],
        inferenceConfig: {
          maxTokens: options.maxTokens ?? 400,
          // A retry after invalid output runs deterministically.
          temperature: attempt === 1 ? options.temperature ?? 0.2 : 0,
        },
      }), { abortSignal: signal });
    } catch (error) {
      const reason = classify(error, signal);
      if (reason === "auth") circuitOpenUntil = Date.now() + 60_000;
      logEvent("bedrock.converse", {
        ...base, attempt, outcome: reason, latencyMs: Date.now() - attemptStart,
        errorName: (error as Error)?.name, httpStatus: (error as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode,
      });
      throw new BedrockCallError(reason, `Bedrock call failed (${reason}).`, { cause: error });
    }

    const inputTokens = response.usage?.inputTokens ?? 0;
    const outputTokens = response.usage?.outputTokens ?? 0;
    const totalTokens = response.usage?.totalTokens ?? inputTokens + outputTokens;
    const costUsd = (inputTokens / 1000) * cfg.priceInputPer1k + (outputTokens / 1000) * cfg.priceOutputPer1k;
    rollUsage();
    usage.tokensDay += totalTokens;
    usage.tokensHour += totalTokens;
    usage.costUsd += costUsd;
    usage.calls += 1;
    saveUsage(cfg.usageFile);
    const metrics = {
      ...base, attempt, latencyMs: Date.now() - attemptStart, modelLatencyMs: response.metrics?.latencyMs,
      inputTokens, outputTokens, totalTokens, estCostUsd: Number(costUsd.toFixed(8)),
      tokensToday: usage.tokensDay, tokensThisHour: usage.tokensHour, estCostTodayUsd: Number(usage.costUsd.toFixed(6)),
      stopReason: response.stopReason, requestId: response.$metadata?.requestId,
    };

    try {
      if (response.stopReason === "max_tokens") throw new OutputValidationError("Model output was truncated at maxTokens.");
      const text = response.output?.message?.content?.map((block) => block.text ?? "").join("") ?? "";
      const value = options.validate(extractJson(text));
      logEvent("bedrock.converse", { ...metrics, outcome: "ok" });
      return { value, modelId: cfg.modelId, latencyMs: Date.now() - started, attempts: attempt, usage: { inputTokens, outputTokens, totalTokens } };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      logEvent("bedrock.converse", { ...metrics, outcome: "invalid_output", detail });
      lastError = new BedrockCallError("invalid_output", detail, { cause: error });
      if (signal.aborted) break;
    }
  }
  throw lastError ?? new BedrockCallError("invalid_output", "Model output failed validation.");
}
