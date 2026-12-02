// Cognitive Shield model benchmark runner.
//
// Runs the production prompts, validators and inference settings (src/lib/ai/*) against
// evaluation/datasets/golden_cases.jsonl for several Amazon Nova models, plus the rule baseline.
// It never touches the production app: it is a separate process, it does not use the app's
// cache or usage file, and it selects the model per call through BEDROCK_MODEL_ID.
//
//   node --experimental-strip-types evaluation/runner/run.mjs [options]
//     --models a,b        model IDs (default: the four candidates)
//     --endpoints x,y     evaluate,socratic,policy,investigate (default: all)
//     --limit N           first N cases per endpoint (pilot)
//     --concurrency N     parallel inference calls (default 2)
//     --max-cost USD      stop scheduling new calls once spend reaches this (default 0.90)
//     --out FILE          raw results JSONL (default evaluation/results/raw_results.jsonl)
//     --dry-run           mock Bedrock (no AWS calls) to test the pipeline locally
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomUUID } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const arg = (name, fallback) => {
  const i = process.argv.indexOf("--" + name);
  return i < 0 ? fallback : process.argv[i + 1];
};
const flag = (name) => process.argv.includes("--" + name);
// --configs NAME=DIR[,NAME=DIR]: source trees to compare in one process (e.g. P0 = production prompts, P1 = revised).
const configs = arg("configs", "default=.").split(",").map((s) => { const [name, dir] = s.split("="); return { name, dir: join(root, dir) }; });
const goldenFile = arg("golden", join(root, "evaluation/datasets/golden_cases.jsonl"));

export const PRICES = { // USD per 1M tokens (input, output), us-east-1 on-demand list price
  "us.amazon.nova-micro-v1:0": [0.035, 0.14],
  "us.amazon.nova-lite-v1:0": [0.06, 0.24],
  "us.amazon.nova-pro-v1:0": [0.8, 3.2],
  "us.amazon.nova-2-lite-v1:0": [0.3, 2.5],
  "global.amazon.nova-2-lite-v1:0": [0.3, 2.5],
};
const models = (arg("models", Object.keys(PRICES).filter((m) => !m.startsWith("global.")).join(","))).split(",");
const endpoints = arg("endpoints", "evaluate,socratic,policy,investigate").split(",");
const limit = Number(arg("limit", "0")) || Infinity;
const concurrency = Number(arg("concurrency", "2"));
const maxCost = Number(arg("max-cost", "0.90"));
const outFile = arg("out", join(root, "evaluation", "results", "raw_results.jsonl"));
const dryRun = flag("dry-run");
const smokeCalls = Number(arg("smoke", "3"));
for (const m of models) if (!PRICES[m]) throw new Error("No price for " + m);

// Benchmark-process settings only. Production limits live in the app process and are untouched.
Object.assign(process.env, {
  AI_PROVIDER: "bedrock", RISK_OPS_PROVIDER: "bedrock", AI_CACHE_TTL_SECONDS: "0",
  BEDROCK_DAILY_TOKEN_BUDGET: "1000000000", BEDROCK_HOURLY_TOKEN_BUDGET: "1000000000",
  BEDROCK_MAX_CONCURRENCY: "16", BEDROCK_QUEUE_WAIT_MS: "600000",
  AWS_REGION: process.env.AWS_REGION || "us-east-1",
});
delete process.env.BEDROCK_USAGE_FILE;
delete process.env.BEDROCK_TIMEOUT_MS; // production default (8 s; Copilot 12 s)

const { BedrockRuntimeClient, ConverseCommand } = await import("@aws-sdk/client-bedrock-runtime");
for (const cfg of configs) {
  const u = (p) => pathToFileURL(join(cfg.dir, p)).href;
  const { BedrockAIProvider } = await import(u("src/lib/ai/bedrock-client.ts"));
  const { HeuristicFallbackProvider } = await import(u("src/lib/ai/heuristic-fallback.ts"));
  cfg.mods = {
    bedrock: new BedrockAIProvider(), heuristic: new HeuristicFallbackProvider(),
    investigationProvider: (await import(u("src/lib/ai/investigation-provider.ts"))).investigationProvider,
    investigate: (await import(u("src/lib/risk-ops/investigate.ts"))).investigate,
    getCaseSnapshot: (await import(u("src/lib/risk-ops/cases.ts"))).getCaseSnapshot,
  };
}
const { extractJson } = await import(pathToFileURL(join(configs[0].dir, "src/lib/ai/bedrock-runtime.ts")).href);

// ---------- capture every Converse attempt and runtime log event per task ----------
const als = new AsyncLocalStorage();
const realSend = BedrockRuntimeClient.prototype.send;
const realLog = console.log;
console.log = (...args) => {
  const store = als.getStore();
  if (store && typeof args[0] === "string" && args[0].startsWith("{")) {
    try { store.events.push(JSON.parse(args[0])); return; } catch { /* not ours */ }
  }
  process.stderr.write(args.join(" ") + "\n");
};
BedrockRuntimeClient.prototype.send = async function (command, options) {
  const store = als.getStore();
  const started = performance.now();
  const record = { modelId: command.input?.modelId, startedAt: new Date().toISOString() };
  try {
    const res = dryRun ? await mockSend(command) : await realSend.call(this, command, options);
    Object.assign(record, {
      latencyMs: Math.round(performance.now() - started), modelLatencyMs: res.metrics?.latencyMs,
      inputTokens: res.usage?.inputTokens ?? 0, outputTokens: res.usage?.outputTokens ?? 0,
      stopReason: res.stopReason, bedrockRequestId: res.$metadata?.requestId,
      rawText: (res.output?.message?.content ?? []).map((b) => b.text ?? "").join(""),
    });
    return res;
  } catch (error) {
    Object.assign(record, { latencyMs: Math.round(performance.now() - started), errorName: error?.name, errorMessage: String(error?.message).slice(0, 200) });
    throw error;
  } finally {
    store?.attempts.push(record);
  }
};

// Deterministic fake model for --dry-run: valid JSON for every task, with one invalid first attempt.
let mockCount = 0;
async function mockSend(command) {
  const system = command.input.system?.[0]?.text ?? "";
  const user = command.input.messages[0].content[0].text;
  await new Promise((r) => setTimeout(r, 5));
  mockCount++;
  let text;
  const body = JSON.parse(user);
  if (mockCount % 17 === 0) text = "not json";
  else if ("policyDecision" in body) text = JSON.stringify({ score: 80, recommendedLevel: 2, scoreLabel: "Rui ro cao (mock)", reasoningSteps: ["Tin hieu: tai khoan moi (mock).", "Rui ro: bi hoi thuc (mock).", "Can thiep: hoi phan tu (mock)."] });
  else if ("answerOptions" in body) text = JSON.stringify({ heading: "Dung lai kiem tra", description: "Giao dich co dau hieu bat thuong (mock).", question: "Ban da xac minh nguoi nhan chua?", educationalTip: "Goi tong dai chinh thuc de kiem tra (mock)." });
  else if ("instruction" in body) text = JSON.stringify({ ruleName: "rule_mock_policy", conditions: [{ field: "tx.memo", op: "contains_any", value: ["cong an"] }], action: { type: "socratic_inquiry" } });
  else text = JSON.stringify({ keys: [body.facts?.[0]?.key].filter(Boolean) });
  void system;
  return { output: { message: { content: [{ text }] } }, stopReason: "end_turn", usage: { inputTokens: Math.ceil(user.length / 3), outputTokens: Math.ceil(text.length / 3) }, metrics: { latencyMs: 5 }, $metadata: { requestId: randomUUID() } };
}

// ---------- tasks ----------
const setModel = (modelId) => {
  process.env.BEDROCK_MODEL_ID = modelId;
  [process.env.BEDROCK_PRICE_INPUT_PER_1K, process.env.BEDROCK_PRICE_OUTPUT_PER_1K] = PRICES[modelId].map((p) => String(p / 1000));
};
const cost = (modelId, a) => (a.inputTokens * PRICES[modelId][0] + a.outputTokens * PRICES[modelId][1]) / 1e6;

// Model choice and the call happen in the same synchronous tick, so concurrent tasks cannot
// see each other's BEDROCK_MODEL_ID (converseJson reads its config before its first await).
const runners = {
  async evaluate(c, modelId, variant, { bedrock, heuristic, investigationProvider, investigate, getCaseSnapshot }) {
    const policy = await heuristic.evaluateCoercionRisk(c.input);
    setModel(modelId);
    const result = await bedrock.assessRisk(c.input, variant === "blind" ? {} : policy);
    return { final: result.value, policyLevel: policy.level };
  },
  async socratic(c, modelId, _variant, { bedrock, heuristic, investigationProvider, investigate, getCaseSnapshot }) {
    const policy = await heuristic.evaluateCoercionRisk(c.input);
    const template = await heuristic.generateSocraticInquiry(c.input, { ...policy, level: Math.max(2, policy.level) });
    setModel(modelId);
    const result = await bedrock.personalizeSocratic(c.input, template);
    return { final: { ...template, ...result.value, options: template.options }, templateQuestion: template.question };
  },
  async policy(c, modelId, _variant, { bedrock, heuristic, investigationProvider, investigate, getCaseSnapshot }) {
    setModel(modelId);
    const result = await bedrock.compilePolicy(c.input.naturalText);
    return { final: result.value };
  },
  async investigate(c, modelId, _variant, { bedrock, heuristic, investigationProvider, investigate, getCaseSnapshot }) {
    const snapshot = getCaseSnapshot(c.input.caseId, c.input.asOf);
    setModel(modelId);
    const provider = investigationProvider();
    let offeredKeys = null;
    let selected = null;
    const wrapped = { ...provider, async select(q, facts) {
      offeredKeys = facts.map((f) => f.key);
      const response = await provider.select(q, facts);
      selected = JSON.parse(typeof response === "string" ? response : response.text).keys;
      return response;
    } };
    const answer = await investigate(snapshot, c.input.question, wrapped);
    return {
      final: { selectedKeys: selected, mode: answer.mode, findings: answer.findings.length, fallbackDetail: answer.fallbackDetail },
      offeredCount: offeredKeys?.length ?? 0, providerCalled: offeredKeys !== null,
      failed: answer.mode !== "bedrock",
    };
  },
};

// Rule baseline: what production returns without a model.
const ruleRunners = {
  async evaluate(c, { heuristic }) {
    const e = await heuristic.evaluateCoercionRisk(c.input);
    return { level: e.level, score: e.score, scoreLabel: e.scoreLabel, reasoningSteps: e.reasoningSteps };
  },
  async socratic(c, { heuristic }) {
    const policy = await heuristic.evaluateCoercionRisk(c.input);
    return heuristic.generateSocraticInquiry(c.input, { ...policy, level: Math.max(2, policy.level) });
  },
  async policy(c, { heuristic }) { return { compiledCode: await heuristic.compileNaturalLanguagePolicy(c.input.naturalText) }; },
  async investigate(c, { investigate, getCaseSnapshot }) {
    const answer = await investigate(getCaseSnapshot(c.input.caseId, c.input.asOf), c.input.question, undefined);
    return { selectedKeys: [], mode: answer.mode, findings: answer.findings.length };
  },
};

// ---------- execution ----------
const cases = readFileSync(goldenFile, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const byEndpoint = (e) => cases.filter((c) => c.endpoint === e).slice(0, limit);
const runId = new Date().toISOString().replace(/[:.]/g, "-") + (dryRun ? "-dry" : "");
const sourceHash = (p) => createHash("sha256").update(readFileSync(p)).digest("hex").slice(0, 12);
const meta = {
  type: "run", runId, dryRun, models, endpoints, limit: Number.isFinite(limit) ? limit : null, concurrency, maxCost,
  node: process.version, region: process.env.AWS_REGION, startedAt: new Date().toISOString(),
  configs: configs.map((c) => c.name), golden: goldenFile.replace(root, "").replace(/^[\\/]/, ""), goldenHash: sourceHash(goldenFile),
  sources: Object.fromEntries(configs.map((cfg) => [cfg.name, Object.fromEntries(["src/lib/ai/bedrock-client.ts", "src/lib/ai/bedrock-runtime.ts", "src/lib/ai/schemas.ts",
    "src/lib/ai/investigation-provider.ts", "src/lib/ai/heuristic-fallback.ts"].map((p) => [p, sourceHash(join(cfg.dir, p))]))])),
};
mkdirSync(dirname(outFile), { recursive: true });
if (!existsSync(outFile) || flag("overwrite")) writeFileSync(outFile, "");
const write = (row) => appendFileSync(outFile, JSON.stringify({ runId, ...row }) + "\n");
write(meta);

let spent = 0;
let stopped = false;
const tally = {};

// Seeded shuffle so model order per case is fixed across reruns but not always the same model first.
function shuffled(list, seedText) {
  let seed = parseInt(createHash("sha256").update(seedText).digest("hex").slice(0, 8), 16);
  const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const tasks = [];
for (const endpoint of endpoints) {
  for (const c of byEndpoint(endpoint)) {
    const variants = endpoint === "evaluate" ? ["anchored", "blind"] : ["default"];
    const combos = configs.flatMap((cfg) => models.map((modelId) => ({ cfg, modelId })));
    for (const variant of variants) for (const { cfg, modelId } of shuffled(combos, c.id + variant)) tasks.push({ endpoint, c, modelId, variant, cfg });
  }
}

async function runTask({ endpoint, c, modelId, variant, cfg }) {
  if (stopped || spent >= maxCost) {
    stopped = true;
    write({ type: "result", config: cfg.name, model: modelId, endpoint, variant, caseId: c.id, skipped: "max_cost" });
    return;
  }
  const store = { attempts: [], events: [] };
  const started = performance.now();
  let out = {};
  let error;
  await als.run(store, async () => {
    try { out = await runners[endpoint](c, modelId, variant, cfg.mods); } catch (e) { error = { reason: e?.reason ?? "error", name: e?.name, message: String(e?.message).slice(0, 200) }; }
  });
  const latencyMs = Math.round(performance.now() - started);
  const converse = store.events.filter((e) => e.event === "bedrock.converse");
  const attempts = store.attempts.map((a, i) => {
    let jsonValid = false;
    try { if (a.rawText !== undefined) { extractJson(a.rawText); jsonValid = true; } } catch { /* invalid */ }
    return { n: i + 1, ...a, jsonValid, outcome: converse[i]?.outcome ?? (a.errorName ? "error" : undefined), detail: converse[i]?.detail };
  });
  const modelMismatch = attempts.some((a) => a.modelId !== modelId);
  const usage = attempts.reduce((s, a) => ({ inputTokens: s.inputTokens + (a.inputTokens ?? 0), outputTokens: s.outputTokens + (a.outputTokens ?? 0) }), { inputTokens: 0, outputTokens: 0 });
  const costUsd = cost(modelId, usage);
  spent += costUsd;
  const failed = Boolean(error) || out.failed === true;
  const errorReason = error?.reason ?? (out.failed ? (out.final?.fallbackDetail ? "provider_fallback" : "no_provider") : undefined);
  write({
    type: "result", config: cfg.name, model: modelId, endpoint, variant, caseId: c.id, ok: !failed, final: out.final ?? null,
    error: failed ? { reason: errorReason, ...(error ?? {}), detail: out.final?.fallbackDetail } : undefined,
    policyLevel: out.policyLevel, templateQuestion: out.templateQuestion, offeredCount: out.offeredCount, providerCalled: out.providerCalled,
    attempts, attemptCount: attempts.length, firstAttemptJsonValid: attempts[0]?.jsonValid ?? false,
    firstAttemptSchemaValid: attempts[0]?.outcome === "ok", retried: attempts.length > 1,
    latencyMs, usage, costUsd: Number(costUsd.toFixed(8)), modelMismatch,
  });
  const k = cfg.name + " " + modelId + " " + endpoint;
  tally[k] = tally[k] ?? { n: 0, ok: 0 };
  tally[k].n++;
  if (!failed) tally[k].ok++;
}

async function pool(items, n, fn) {
  let next = 0;
  let done = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await fn(item);
      if (++done % 25 === 0) process.stderr.write(`  ${done}/${items.length} tasks, spent $${spent.toFixed(4)}\n`);
    }
  }));
}

// 1) Rule baseline (no AWS)
for (const cfg of configs) for (const endpoint of endpoints) {
  for (const c of byEndpoint(endpoint)) {
    const started = performance.now();
    const final = await ruleRunners[endpoint](c, cfg.mods);
    write({ type: "result", config: cfg.name, model: "rules", endpoint, variant: "default", caseId: c.id, ok: true, final, latencyMs: Math.round(performance.now() - started), attempts: [], usage: { inputTokens: 0, outputTokens: 0 }, costUsd: 0 });
  }
}

// 2) Smoke latency: tiny Converse calls, reported separately from task latency
const smokeClient = new BedrockRuntimeClient({ region: process.env.AWS_REGION, maxAttempts: 1 });
for (let i = 0; i < smokeCalls; i++) {
  for (const modelId of shuffled(models, "smoke" + i)) {
    const store = { attempts: [], events: [] };
    let errorName;
    await als.run(store, async () => {
      try {
        await smokeClient.send(new ConverseCommand({ modelId, messages: [{ role: "user", content: [{ text: "Reply with: ok" }] }], inferenceConfig: { maxTokens: 10, temperature: 0 } }), { abortSignal: AbortSignal.timeout(20000) });
      } catch (e) { errorName = e?.name; }
    });
    const a = store.attempts[0] ?? {};
    const c = cost(modelId, { inputTokens: a.inputTokens ?? 0, outputTokens: a.outputTokens ?? 0 });
    spent += c;
    write({ type: "smoke", model: modelId, ok: !errorName, errorName, latencyMs: a.latencyMs, modelLatencyMs: a.modelLatencyMs, usage: { inputTokens: a.inputTokens, outputTokens: a.outputTokens }, costUsd: c });
  }
}

// 3) Full tasks
process.stderr.write(`running ${tasks.length} model tasks (concurrency ${concurrency}, cap $${maxCost})\n`);
await pool(tasks, concurrency, runTask);

const summary = { type: "run_end", runId, finishedAt: new Date().toISOString(), tasks: tasks.length, spentUsd: Number(spent.toFixed(6)), stoppedForCost: stopped, tally };
write(summary);
console.log = realLog;
process.stdout.write(JSON.stringify(summary, null, 1) + "\n");
