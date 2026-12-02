// Bedrock pipeline with a mocked SDK transport: validation, retries, fallback, budget and logging.
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { BedrockRuntimeClient } = require("@aws-sdk/client-bedrock-runtime");
const runtime = require("../src/lib/ai/bedrock-runtime.ts");
const { AIProvider } = require("../src/lib/ai/index.ts");
const { PRESET_SCENARIOS } = require("../src/data/presets.ts");
const { validatePolicyAst, renderPolicy, parseTransactionPayload } = require("../src/lib/ai/schemas.ts");
const { investigationProvider } = require("../src/lib/ai/investigation-provider.ts");
const { investigate } = require("../src/lib/risk-ops/investigate.ts");
const { getCaseSnapshot } = require("../src/lib/risk-ops/cases.ts");

const reply = (text, usage = { inputTokens: 120, outputTokens: 80, totalTokens: 200 }) => ({
  output: { message: { role: "assistant", content: [{ text }] } },
  stopReason: "end_turn", usage, metrics: { latencyMs: 42 }, $metadata: { requestId: "req-test" },
});
const steps = ["Tín hiệu ngữ cảnh: tài khoản mới và số tiền lớn.", "Rủi ro nhận thức: người gửi bị hối thúc.", "Quyết định can thiệp: hỏi phản tư trước khi chuyển."];

beforeEach(() => {
  process.env.AI_PROVIDER = "bedrock";
  process.env.BEDROCK_MODEL_ID = "us.amazon.nova-lite-v1:0";
  for (const name of ["BEDROCK_DAILY_TOKEN_BUDGET", "BEDROCK_HOURLY_TOKEN_BUDGET", "BEDROCK_MAX_CONCURRENCY", "BEDROCK_QUEUE_WAIT_MS", "BEDROCK_USAGE_FILE"]) {
    delete process.env[name];
  }
  process.env.AI_CACHE_TTL_SECONDS = "0";
  runtime.resetBedrockStateForTests();
  AIProvider.clearCache();
});

test("Converse: parses fenced JSON, uses the Nova model, logs tokens without prompt text", async (t) => {
  const logs = [];
  t.mock.method(console, "log", (line) => logs.push(JSON.parse(line)));
  let command;
  t.mock.method(BedrockRuntimeClient.prototype, "send", async (cmd) => { command = cmd; return reply("```json\n{\"ok\":true}\n```"); });
  const result = await runtime.converseJson({ task: "t", system: "SYSTEM-SECRET", user: "USER-SECRET", validate: (v) => v });
  assert.deepEqual(result.value, { ok: true });
  assert.equal(command.input.modelId, "us.amazon.nova-lite-v1:0");
  assert.equal(result.usage.totalTokens, 200);
  const entry = logs.find((l) => l.event === "bedrock.converse");
  assert.equal(entry.outcome, "ok");
  assert.equal(entry.inputTokens, 120);
  assert.equal(entry.outputTokens, 80);
  assert.ok(entry.estCostUsd > 0);
  assert.doesNotMatch(JSON.stringify(logs), /SECRET/);
});

test("Converse: retries once on invalid output, then reports invalid_output", async (t) => {
  t.mock.method(console, "log", () => {});
  const send = t.mock.method(BedrockRuntimeClient.prototype, "send", async () => reply("not json"));
  send.mock.mockImplementationOnce(async () => reply("still not json"), 0);
  send.mock.mockImplementationOnce(async () => reply('{"ok":1}'), 1);
  const ok = await runtime.converseJson({ task: "t", system: "s", user: "u", validate: (v) => v });
  assert.equal(ok.attempts, 2);
  assert.equal(send.mock.calls[1].arguments[0].input.inferenceConfig.temperature, 0);
  await assert.rejects(runtime.converseJson({ task: "t", system: "s", user: "u", validate: (v) => v }),
    (e) => e.reason === "invalid_output");
});

test("Converse: auth errors open the circuit; budget stops calls; disabled never calls", async (t) => {
  t.mock.method(console, "log", () => {});
  const send = t.mock.method(BedrockRuntimeClient.prototype, "send", async () => {
    throw Object.assign(new Error("no creds"), { name: "CredentialsProviderError" });
  });
  const call = () => runtime.converseJson({ task: "t", system: "s", user: "u", validate: (v) => v });
  await assert.rejects(call(), (e) => e.reason === "auth");
  await assert.rejects(call(), (e) => e.reason === "circuit_open");
  assert.equal(send.mock.callCount(), 1);

  runtime.resetBedrockStateForTests();
  process.env.BEDROCK_DAILY_TOKEN_BUDGET = "150";
  send.mock.mockImplementation(async () => reply('{"a":1}'));
  await call();
  await assert.rejects(call(), (e) => e.reason === "budget");
  assert.equal(send.mock.callCount(), 2);

  process.env.AI_PROVIDER = "heuristic";
  await assert.rejects(call(), (e) => e.reason === "disabled");
  assert.equal(send.mock.callCount(), 2);
});

test("Studio evaluate: policy level is kept, score clamped to the level band, disagreement surfaced", async (t) => {
  t.mock.method(console, "log", () => {});
  t.mock.method(BedrockRuntimeClient.prototype, "send", async () =>
    reply(JSON.stringify({ score: 99, recommendedLevel: 3, scoreLabel: "Mạo danh cơ quan pháp luật", reasoningSteps: steps })));
  const evaluation = await AIProvider.evaluateCoercionRisk(PRESET_SCENARIOS.police.payload);
  assert.equal(evaluation.level, 2);
  assert.equal(evaluation.score, 94);
  assert.equal(evaluation.scoreLabel, "Mạo danh cơ quan pháp luật");
  assert.equal(evaluation.engine.provider, "bedrock");
  assert.equal(evaluation.engine.recommendedLevel, 3);
  assert.equal(evaluation.reasoningSteps.length, 4);
  assert.match(evaluation.traceId, /^TR-AWS-/);

  const limited = await AIProvider.evaluateCoercionRisk(PRESET_SCENARIOS.clean.payload, { allowModel: false });
  assert.equal(limited.level, 0);
  assert.equal(limited.engine.fallbackReason, "rate_limited");
});

test("Studio evaluate falls back to the heuristic when the model output is out of schema", async (t) => {
  t.mock.method(console, "log", () => {});
  t.mock.method(BedrockRuntimeClient.prototype, "send", async () =>
    reply(JSON.stringify({ score: "high", recommendedLevel: 7, scoreLabel: "x", reasoningSteps: [] })));
  const evaluation = await AIProvider.evaluateCoercionRisk(PRESET_SCENARIOS.job.payload);
  assert.equal(evaluation.level, 2);
  assert.equal(evaluation.score, 74);
  assert.deepEqual(evaluation.engine, {
    provider: "heuristic", fallbackReason: "invalid_output",
    escalation: { ruleLevel: 2, finalLevel: 2, escalated: false, reason: "flag_off", signals: [] },
  });
});

test("Studio socratic: Nova rewrites text but answer options stay deterministic", async (t) => {
  t.mock.method(console, "log", () => {});
  t.mock.method(BedrockRuntimeClient.prototype, "send", async () => reply(JSON.stringify({
    heading: "Dừng lại một chút", description: "Cơ quan điều tra không nhận tiền qua tài khoản cá nhân.",
    question: "Người gọi có yêu cầu bạn giữ bí mật và chuyển ngay không?", educationalTip: "Gọi 113 hoặc người thân để kiểm tra.",
    options: [{ id: "x", label: "hijack", isCoercedAnswer: false }],
  })));
  const { inquiry, engine } = await AIProvider.generateSocraticInquiry(PRESET_SCENARIOS.police.payload);
  assert.equal(engine.provider, "bedrock");
  assert.equal(inquiry.heading, "Dừng lại một chút");
  assert.deepEqual(inquiry.options, PRESET_SCENARIOS.police.defaultSocratic.options);
  const clean = await AIProvider.generateSocraticInquiry(PRESET_SCENARIOS.clean.payload);
  assert.equal(clean.inquiry, null);
});

test("Policy AST: whitelist validation and deterministic rendering", async (t) => {
  const ast = validatePolicyAst({ ruleName: "rule_task_fraud", conditions: [
    { field: "tx.memo", op: "contains_any", value: ["Nhiệm vụ", "hoa hong"] },
    { field: "account.age_days", op: "<", value: 30 },
  ], action: { type: "evidence_challenge", level: 3 } });
  assert.equal(ast.action.level, 2);
  assert.equal(renderPolicy(ast), '✓ COMPILED: rule_task_fraud = nlp.has_keywords(["nhiem vu","hoa hong"]) && (account.age_days < 30) => action.evidence_challenge(level=2)');
  assert.throws(() => validatePolicyAst({ ruleName: "rule_x_y", conditions: [{ field: "process.env", op: "==", value: 1 }], action: { type: "pass_through" } }));
  assert.throws(() => validatePolicyAst({ ruleName: "drop table", conditions: [], action: { type: "pass_through" } }));

  t.mock.method(console, "log", () => {});
  t.mock.method(BedrockRuntimeClient.prototype, "send", async () => reply(JSON.stringify(ast)));
  const compiled = await AIProvider.compileNaturalLanguagePolicy("Kiểm tra nạp tiền làm nhiệm vụ");
  assert.equal(compiled.engine.provider, "bedrock");
  assert.match(compiled.compiledCode, /^✓ COMPILED: rule_task_fraud/);
});

test("HTTP payload validation keeps only whitelisted, bounded fields", () => {
  const ok = parseTransactionPayload({ ...PRESET_SCENARIOS.police.payload, injected: "x" });
  assert.equal(ok.injected, undefined);
  assert.equal(ok.amount, 50000000);
  assert.equal(parseTransactionPayload({ ...PRESET_SCENARIOS.police.payload, memo: "x".repeat(201) }), null);
  assert.equal(parseTransactionPayload({ ...PRESET_SCENARIOS.police.payload, amount: -1 }), null);
  assert.equal(parseTransactionPayload({ ...PRESET_SCENARIOS.police.payload, category: "<script>" }), null);
  for (const preset of Object.values(PRESET_SCENARIOS)) assert.ok(parseTransactionPayload(preset.payload), preset.id);
  assert.equal(parseTransactionPayload(null), null);
});

test("Copilot via Bedrock: Nova selects from offered keys; failures map to app messages", async (t) => {
  t.mock.method(console, "log", () => {});
  process.env.RISK_OPS_PROVIDER = "bedrock";
  const snapshot = getCaseSnapshot("CASE-02", "2026-11-20T11:20:00+07:00");
  const send = t.mock.method(BedrockRuntimeClient.prototype, "send", async (cmd) => {
    const { facts } = JSON.parse(cmd.input.messages[0].content[0].text);
    return reply(JSON.stringify({ keys: [facts[0].key] }));
  });
  const answer = await investigate(snapshot, "W201 nhận bao nhiêu ngày 06/11?", investigationProvider());
  assert.equal(answer.mode, "bedrock");
  assert.equal(answer.model, "us.amazon.nova-lite-v1:0");
  assert.equal(answer.findings[0].evidenceIds.length, 19);

  send.mock.mockImplementation(async () => { throw Object.assign(new Error("denied"), { name: "AccessDeniedException" }); });
  const denied = await investigate(snapshot, "W201 nhận bao nhiêu ngày 06/11?", investigationProvider());
  assert.equal(denied.mode, "local");
  assert.match(denied.fallbackDetail, /IAM role/);
  assert.equal(denied.findings[0].evidenceIds.length, 19);
});

test("Budgets: defaults are 500k/day and 100k/hour; hourly cap stops calls while the day has room", async (t) => {
  t.mock.method(console, "log", () => {});
  const cfg = runtime.bedrockConfig();
  assert.deepEqual([cfg.dailyTokenBudget, cfg.hourlyTokenBudget, cfg.maxConcurrency], [500000, 100000, 3]);
  process.env.BEDROCK_HOURLY_TOKEN_BUDGET = "150";
  const send = t.mock.method(BedrockRuntimeClient.prototype, "send", async () => reply('{"a":1}'));
  const call = () => runtime.converseJson({ task: "t", system: "s", user: "u", validate: (v) => v });
  await call();
  await assert.rejects(call(), (e) => e.reason === "budget");
  assert.equal(send.mock.callCount(), 1);
  const usage = runtime.bedrockUsageToday();
  assert.deepEqual([usage.tokens, usage.tokensThisHour], [200, 200]);
});

test("Budgets: every attempt is counted and a validation retry is refused once the budget is spent", async (t) => {
  t.mock.method(console, "log", () => {});
  const send = t.mock.method(BedrockRuntimeClient.prototype, "send", async () => reply("not json"));
  send.mock.mockImplementationOnce(async () => reply("bad"), 0);
  send.mock.mockImplementationOnce(async () => reply('{"ok":1}'), 1);
  await runtime.converseJson({ task: "t", system: "s", user: "u", validate: (v) => v });
  assert.equal(runtime.bedrockUsageToday().tokens, 400);

  runtime.resetBedrockStateForTests();
  process.env.BEDROCK_DAILY_TOKEN_BUDGET = "150";
  send.mock.mockImplementation(async () => reply("bad"));
  await assert.rejects(runtime.converseJson({ task: "t", system: "s", user: "u", validate: (v) => v }), (e) => e.reason === "budget");
  assert.equal(send.mock.callCount(), 3);
});

test("Concurrency: calls beyond BEDROCK_MAX_CONCURRENCY wait, then fail with busy; slots are released", async (t) => {
  t.mock.method(console, "log", () => {});
  process.env.BEDROCK_MAX_CONCURRENCY = "1";
  process.env.BEDROCK_QUEUE_WAIT_MS = "50";
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const send = t.mock.method(BedrockRuntimeClient.prototype, "send", async () => { await gate; return reply('{"a":1}'); });
  const call = () => runtime.converseJson({ task: "t", system: "s", user: "u", validate: (v) => v });
  const first = call();
  await assert.rejects(call(), (e) => e.reason === "busy");
  assert.equal(runtime.bedrockUsageToday().inFlight, 1);
  release();
  await first;
  assert.equal(runtime.bedrockUsageToday().inFlight, 0);
  send.mock.mockImplementation(async () => reply('{"a":1}'));
  await call();
  assert.equal(runtime.bedrockUsageToday().inFlight, 0);
});

test("Usage persistence: counters survive a restart; corrupt or missing files start from zero", async (t) => {
  t.mock.method(console, "log", () => {});
  const fs = require("node:fs");
  const path = require("node:path");
  const file = path.join(require("node:os").tmpdir(), "cs-usage-" + process.pid + ".json");
  process.env.BEDROCK_USAGE_FILE = file;
  t.mock.method(BedrockRuntimeClient.prototype, "send", async () => reply('{"a":1}'));
  await runtime.converseJson({ task: "t", system: "s", user: "u", validate: (v) => v });
  runtime.resetBedrockStateForTests();
  assert.deepEqual([runtime.bedrockUsageToday().tokens, runtime.bedrockUsageToday().calls], [200, 1]);
  fs.writeFileSync(file, "{not json");
  runtime.resetBedrockStateForTests();
  assert.equal(runtime.bedrockUsageToday().tokens, 0);
  fs.rmSync(file, { force: true });
  runtime.resetBedrockStateForTests();
  assert.equal(runtime.bedrockUsageToday().tokens, 0);
});

test("Budgets: an optional daily USD cap stops calls once the estimated spend reaches it", async (t) => {
  t.mock.method(console, "log", () => {});
  process.env.BEDROCK_DAILY_COST_BUDGET_USD = "0.0005";
  process.env.BEDROCK_PRICE_INPUT_PER_1K = "0.0008";
  process.env.BEDROCK_PRICE_OUTPUT_PER_1K = "0.0032";
  try {
    const send = t.mock.method(BedrockRuntimeClient.prototype, "send", async () => reply('{"a":1}', { inputTokens: 500, outputTokens: 100, totalTokens: 600 }));
    const call = () => runtime.converseJson({ task: "t", system: "s", user: "u", validate: (v) => v });
    await call(); // 500 * 0.0008/1k + 100 * 0.0032/1k = $0.00072 >= $0.0005
    await assert.rejects(call(), (e) => e.reason === "budget");
    assert.equal(send.mock.callCount(), 1);
  } finally {
    for (const k of ["BEDROCK_DAILY_COST_BUDGET_USD", "BEDROCK_PRICE_INPUT_PER_1K", "BEDROCK_PRICE_OUTPUT_PER_1K"]) delete process.env[k];
  }
});

test("Model labels cover Nova 1 and Nova 2 IDs", () => {
  const { modelLabel } = require("../src/lib/ai/engine-label.ts");
  assert.equal(modelLabel("us.amazon.nova-pro-v1:0"), "Amazon Nova Pro");
  assert.equal(modelLabel("us.amazon.nova-lite-v1:0"), "Amazon Nova Lite");
  assert.equal(modelLabel("us.amazon.nova-2-lite-v1:0"), "Amazon Nova 2 Lite");
});
