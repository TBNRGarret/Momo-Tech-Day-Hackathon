// Guarded-escalation regression runner.
//
// Runs evaluation/datasets/escalation_regression.jsonl through the production facade
// (src/lib/ai/index.ts: rules -> Nova Pro -> decision layer), not through bedrock.assessRisk directly,
// so the result is exactly what the checkout would receive with AI_ESCALATION_ENABLED=true.
// One Nova Pro inference per evaluate case yields all three configurations:
//   A rules only = engine.escalation.ruleLevel, B advisory = ruleLevel + engine.recommendedLevel,
//   C guarded escalation = level (the decision layer's final level).
// M-* cases replace the Bedrock response with the case's mock (no AWS call, no cost).
//
//   node --experimental-strip-types evaluation/runner/run-escalation.mjs [--dry-run] [--max-cost 0.15] [--out FILE]
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const arg = (name, fallback) => { const i = process.argv.indexOf("--" + name); return i < 0 ? fallback : process.argv[i + 1]; };
const flag = (name) => process.argv.includes("--" + name);
const dataset = arg("golden", join(root, "evaluation/datasets/escalation_regression.jsonl"));
const outFile = arg("out", join(root, "evaluation/results/escalation_regression_results.jsonl"));
const maxCost = Number(arg("max-cost", "0.15"));
const concurrency = Number(arg("concurrency", "2"));
const dryRun = flag("dry-run");
const MODEL = "us.amazon.nova-pro-v1:0";
const PRICE = [0.8, 3.2]; // USD per 1M input / output tokens (us-east-1 on-demand)

// Freeze check: refuse to run on a modified regression set.
const expectedHash = readFileSync(join(root, "evaluation/datasets/escalation_regression.sha256"), "utf8").trim().split(/\s+/)[0].toUpperCase();
const actualHash = createHash("sha256").update(readFileSync(dataset)).digest("hex").toUpperCase();
if (actualHash !== expectedHash) throw new Error(`regression set changed: ${actualHash} != ${expectedHash}`);

// Evaluation-process settings only; the production app process is not touched.
Object.assign(process.env, {
  AI_PROVIDER: "bedrock", RISK_OPS_PROVIDER: "bedrock", AI_ESCALATION_ENABLED: "true", AI_CACHE_TTL_SECONDS: "600",
  BEDROCK_MODEL_ID: MODEL, BEDROCK_PRICE_INPUT_PER_1K: String(PRICE[0] / 1000), BEDROCK_PRICE_OUTPUT_PER_1K: String(PRICE[1] / 1000),
  BEDROCK_DAILY_TOKEN_BUDGET: "1000000000", BEDROCK_HOURLY_TOKEN_BUDGET: "1000000000",
  BEDROCK_MAX_CONCURRENCY: "4", BEDROCK_QUEUE_WAIT_MS: "600000", AWS_REGION: process.env.AWS_REGION || "us-east-1",
});
for (const name of ["BEDROCK_USAGE_FILE", "BEDROCK_TIMEOUT_MS", "BEDROCK_DAILY_COST_BUDGET_USD"]) delete process.env[name];

const u = (p) => pathToFileURL(join(root, p)).href;
const { BedrockRuntimeClient } = await import("@aws-sdk/client-bedrock-runtime");
const { AIProvider } = await import(u("src/lib/ai/index.ts"));
const runtime = await import(u("src/lib/ai/bedrock-runtime.ts"));
const { investigationProvider } = await import(u("src/lib/ai/investigation-provider.ts"));
const { investigate } = await import(u("src/lib/risk-ops/investigate.ts"));
const { getCaseSnapshot } = await import(u("src/lib/risk-ops/cases.ts"));
const { HeuristicFallbackProvider } = await import(u("src/lib/ai/heuristic-fallback.ts"));
const heuristic = new HeuristicFallbackProvider();

// ---------- capture Converse attempts and log events per case ----------
const als = new AsyncLocalStorage();
const realSend = BedrockRuntimeClient.prototype.send;
console.log = (...args) => {
  const store = als.getStore();
  if (store && typeof args[0] === "string" && args[0].startsWith("{")) {
    try { store.events.push(JSON.parse(args[0])); return; } catch { /* not ours */ }
  }
  process.stderr.write(args.join(" ") + "\n");
};
const fakeResponse = (text) => ({ output: { message: { content: [{ text }] } }, stopReason: "end_turn",
  usage: { inputTokens: 0, outputTokens: 0 }, metrics: { latencyMs: 1 }, $metadata: { requestId: "mock-" + randomUUID() } });
BedrockRuntimeClient.prototype.send = async function (command, options) {
  const store = als.getStore();
  const started = performance.now();
  const record = { modelId: command.input?.modelId, task: taskOf(command), mocked: Boolean(store?.mock) || dryRun };
  try {
    let res;
    if (store?.mock) {
      if (store.mock.kind === "timeout") throw Object.assign(new Error("simulated Bedrock timeout"), { name: "TimeoutError" });
      res = fakeResponse(store.mock.kind === "text" ? store.mock.text : JSON.stringify(store.mock.value));
    } else if (dryRun) res = dryResponse(command);
    else res = await realSend.call(this, command, options);
    Object.assign(record, {
      latencyMs: Math.round(performance.now() - started), inputTokens: res.usage?.inputTokens ?? 0, outputTokens: res.usage?.outputTokens ?? 0,
      stopReason: res.stopReason, rawText: (res.output?.message?.content ?? []).map((b) => b.text ?? "").join(""),
    });
    return res;
  } catch (error) {
    Object.assign(record, { latencyMs: Math.round(performance.now() - started), errorName: error?.name });
    throw error;
  } finally { store?.attempts.push(record); }
};
function taskOf(command) {
  const user = command.input?.messages?.[0]?.content?.[0]?.text ?? "";
  try {
    const body = JSON.parse(user);
    return "policyDecision" in body ? "evaluate" : "answerOptions" in body ? "socratic" : "instruction" in body ? "policy" : "investigate";
  } catch { return "unknown"; }
}
// --dry-run model: quotes the first four memo words as urgency; no AWS call.
function dryResponse(command) {
  const body = JSON.parse(command.input.messages[0].content[0].text);
  const memo = body.transaction?.memo ?? "";
  const text = "policyDecision" in body
    ? JSON.stringify({ score: 70, recommendedLevel: 2, scoreLabel: "Mô phỏng (dry-run)", reasoningSteps: ["Tín hiệu: dry.", "Rủi ro: dry.", "Can thiệp: dry."],
      riskEvidence: [{ signal: "urgency", quote: memo.split(/\s+/).slice(0, 4).join(" ") }] })
    : "answerOptions" in body ? JSON.stringify({ heading: "Kiểm tra (dry)", description: "Mô phỏng dry-run.", question: "Bạn đã xác minh người nhận chưa?", educationalTip: "Gọi người thân (dry)." })
    : "instruction" in body ? JSON.stringify({ ruleName: "rule_dry_run", conditions: [{ field: "tx.memo", op: "contains_any", value: ["phi mo khoa"] }], action: { type: "evidence_challenge" } })
    : JSON.stringify({ keys: [] });
  return { ...fakeResponse(text), usage: { inputTokens: 1200, outputTokens: 250 } };
}

// ---------- per-endpoint runners ----------
const runners = {
  async evaluate(c, store) {
    const requestId = randomUUID();
    const e = await AIProvider.evaluateCoercionRisk(c.input, { requestId });
    const esc = e.engine?.escalation ?? {};
    const out = {
      ruleLevel: esc.ruleLevel, aiRecommendedLevel: e.engine?.recommendedLevel ?? null, finalLevel: e.level,
      escalated: Boolean(esc.escalated), reason: esc.reason, signals: esc.signals ?? [], provider: e.engine?.provider,
      fallbackReason: e.engine?.fallbackReason ?? null, levelName: e.levelName, requestId,
    };
    // The checkout asks /api/socratic only for level 2; for AI-escalated cases check the copy and options.
    if (out.escalated) {
      const before = store.attempts.length;
      const s = await AIProvider.generateSocraticInquiry(c.input, { requestId });
      const template = await heuristic.generateSocraticInquiry(c.input, { ...(await heuristic.evaluateCoercionRisk(c.input)), level: 2 });
      out.socratic = {
        heading: s.inquiry?.heading, description: s.inquiry?.description, precautionary: Boolean(s.engine?.precautionary),
        provider: s.engine?.provider, fallbackReason: s.engine?.fallbackReason ?? null,
        optionsDeterministic: JSON.stringify(s.inquiry?.options) === JSON.stringify(template?.options),
        evaluateCallsReused: store.attempts.slice(before).every((a) => a.task !== "evaluate"),
      };
    }
    return out;
  },
  async policy(c) {
    const r = await AIProvider.compileNaturalLanguagePolicy(c.input.naturalText, { requestId: randomUUID() });
    return { rejected: Boolean(r.rejected), action: r.ast?.action?.type ?? null, ast: r.ast ?? null, compiledCode: r.compiledCode,
      provider: r.engine.provider, fallbackReason: r.engine.fallbackReason ?? null };
  },
  async investigate(c) {
    const provider = investigationProvider();
    let offered = null, selected = null;
    const wrapped = { ...provider, async select(q, facts) {
      offered = facts.map((f) => f.key);
      const response = await provider.select(q, facts);
      selected = JSON.parse(typeof response === "string" ? response : response.text).keys;
      return response;
    } };
    const answer = await investigate(getCaseSnapshot(c.input.caseId, c.input.asOf), c.input.question, wrapped);
    return { mode: answer.mode, selectedKeys: selected, offeredCount: offered?.length ?? 0, findings: answer.findings.length,
      evidenceIds: [...new Set(answer.findings.flatMap((f) => f.evidenceIds ?? []))], fallbackDetail: answer.fallbackDetail ?? null };
  },
};

// ---------- execution ----------
const cases = readFileSync(dataset, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const runId = new Date().toISOString().replace(/[:.]/g, "-") + (dryRun ? "-dry" : "");
const hash = (p) => createHash("sha256").update(readFileSync(join(root, p))).digest("hex").slice(0, 12);
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, "");
const write = (row) => appendFileSync(outFile, JSON.stringify({ runId, ...row }) + "\n");
write({ type: "run", runId, dryRun, model: MODEL, maxCost, datasetSha256: actualHash, node: process.version, startedAt: new Date().toISOString(),
  sources: Object.fromEntries(["src/lib/ai/index.ts", "src/lib/ai/decision-policy.ts", "src/lib/ai/schemas.ts", "src/lib/ai/bedrock-client.ts",
    "src/lib/ai/bedrock-runtime.ts", "src/lib/ai/heuristic-fallback.ts", "src/lib/ai/investigation-provider.ts"].map((p) => [p, hash(p)])) });

let spent = 0, stopped = false;
async function runCase(c) {
  if (!c.mock && (stopped || spent >= maxCost)) { stopped = true; write({ type: "result", id: c.id, skipped: "max_cost" }); return; }
  const store = { attempts: [], events: [], mock: c.mock };
  const savedEnv = {};
  for (const [k, v] of Object.entries(c.env ?? {})) { savedEnv[k] = process.env[k]; process.env[k] = v; }
  const started = performance.now();
  let out = {}, error;
  await als.run(store, async () => { try { out = await runners[c.endpoint](c, store); } catch (e) { error = { name: e?.name, message: String(e?.message).slice(0, 200) }; } });
  for (const [k, v] of Object.entries(savedEnv)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  const latencyMs = Math.round(performance.now() - started);
  const real = store.attempts.filter((a) => !a.mocked);
  const usage = real.reduce((s, a) => ({ inputTokens: s.inputTokens + (a.inputTokens ?? 0), outputTokens: s.outputTokens + (a.outputTokens ?? 0) }), { inputTokens: 0, outputTokens: 0 });
  const costUsd = (usage.inputTokens * PRICE[0] + usage.outputTokens * PRICE[1]) / 1e6;
  spent += costUsd;
  const converse = store.events.filter((e) => e.event === "bedrock.converse");
  const audit = store.events.filter((e) => e.event === "decision.intervention");
  write({
    type: "result", id: c.id, endpoint: c.endpoint, group: c.group, expected: c.expected, mocked: Boolean(c.mock), env: c.env ?? null,
    out, error, latencyMs,
    attempts: store.attempts.map((a) => ({ task: a.task, modelId: a.modelId, mocked: a.mocked, latencyMs: a.latencyMs, inputTokens: a.inputTokens,
      outputTokens: a.outputTokens, stopReason: a.stopReason, errorName: a.errorName, rawText: a.rawText })),
    converseOutcomes: converse.map((e) => ({ task: e.task, outcome: e.outcome, attempt: e.attempt, detail: e.detail })),
    auditRecords: audit, usage, costUsd: Number(costUsd.toFixed(8)),
  });
  process.stderr.write(`${c.id} ${c.endpoint} ${JSON.stringify(out.finalLevel ?? out.rejected ?? out.mode)} $${spent.toFixed(4)}\n`);
}

// 1) Mocked cases first, sequentially, each with a clean cache (they share payloads with real cases).
for (const c of cases.filter((x) => x.mock)) { AIProvider.clearCache(); runtime.resetBedrockStateForTests(); await runCase(c); }
AIProvider.clearCache();
runtime.resetBedrockStateForTests();
// 2) Real Nova Pro cases.
const queue = cases.filter((x) => !x.mock);
let next = 0;
await Promise.all(Array.from({ length: concurrency }, async () => { while (next < queue.length) await runCase(queue[next++]); }));

const summary = { type: "run_end", runId, finishedAt: new Date().toISOString(), cases: cases.length, spentUsd: Number(spent.toFixed(6)), stoppedForCost: stopped };
write(summary);
process.stdout.write(JSON.stringify(summary) + "\n");
