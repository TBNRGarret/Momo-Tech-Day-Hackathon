const { test } = require("node:test");
const assert = require("node:assert/strict");
const { investigationProvider } = require("../src/lib/ai/investigation-provider.ts");
const { investigate } = require("../src/lib/risk-ops/investigate.ts");
const { getCaseSnapshot } = require("../src/lib/risk-ops/cases.ts");

test("OpenAI Responses selects visible evidence and falls back on HTTP failure", async (t) => {
  process.env.RISK_OPS_PROVIDER = "openai";
  process.env.OPENAI_API_KEY = "test-only";
  process.env.OPENAI_MODEL = "test-model";
  const snapshot = getCaseSnapshot("CASE-01", "2026-11-20T10:59:00+07:00", ["DH-2011"]);
  let captured;
  const fetchMock = t.mock.method(globalThis, "fetch", async (url, opts) => {
    captured = { url, opts };
    return Response.json({ status: "completed", output: [{ type: "message", content: [
      { type: "output_text", text: '{"keys":["receipts"]}' },
    ] }] });
  });
  const answer = await investigate(snapshot, "Tổng thu?", investigationProvider());
  assert.equal(answer.mode, "openai");
  assert.equal(captured.url, "https://api.openai.com/v1/responses");
  const request = JSON.parse(captured.opts.body);
  assert.equal(request.store, false);
  assert.equal(request.model, "test-model");
  assert.doesNotMatch(request.input, /DH-2011|TX-20261120-1109/);
  fetchMock.mock.mockImplementation(async () => new Response(null, { status: 403 }));
  assert.equal((await investigate(snapshot, "Tổng thu?", investigationProvider())).reason, "unavailable");
});

test("W201 qua OpenRouter: chọn model từ cấu hình, hiển thị model phục vụ và giữ 19 giao dịch", async t => {
  process.env.RISK_OPS_PROVIDER = "openrouter";
  process.env.OPENROUTER_API_KEY = "test-router-only";
  const snapshot = getCaseSnapshot("CASE-02", "2026-11-20T11:20:00+07:00");
  const ask = () => investigate(snapshot, "W201 nhận bao nhiêu ngày 06/11?", investigationProvider());
  let served;
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
    assert.equal(options.headers.Authorization, "Bearer test-router-only");
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, process.env.OPENROUTER_MODEL);
    const facts = JSON.parse(payload.messages[1].content).facts;
    if (payload.model === "openrouter/free") {
      assert.equal(payload.response_format.type, "json_schema");
      assert.deepEqual(payload.response_format.json_schema.schema.properties.keys.items.enum,
        facts.map(f => f.key));
    }
    return Response.json({ model: served, choices: [{ finish_reason: "stop",
      message: { content: JSON.stringify({ keys: [facts[0].key] }) } }] });
  });
  for (const model of ["openai/gpt-oss-20b:free", "openrouter/free"]) {
    process.env.OPENROUTER_MODEL = model;
    served = model === "openrouter/free" ? "example/routed-model" : model;
    const answer = await ask();
    assert.equal(answer.mode, "openrouter");
    assert.equal(answer.model, served);
    assert.equal(answer.requestedModel, model);
    assert.match(answer.findings[0].text, /4\.750\.000đ/);
    assert.equal(answer.findings[0].evidenceIds.length, 19);
  }
  mock.mock.mockImplementation(async () => new Response(null, { status: 429 }));
  const limited = await ask();
  assert.equal(limited.mode, "local");
  assert.match(limited.fallbackDetail, /429/);
  assert.equal(limited.model, undefined);
  mock.mock.mockImplementation(async () => Response.json({model: served, choices: [
    {finish_reason:"stop", message:{content:'{"keys":["unknown"]}'}}
  ]}));
  const invalid = await ask();
  assert.equal(invalid.mode, "local");
  assert.match(invalid.fallbackDetail, /bằng chứng/);
  assert.equal(invalid.model, undefined);
  assert.equal(invalid.findings[0].evidenceIds.length, 19);
  const calls = mock.mock.callCount();
  delete process.env.OPENROUTER_API_KEY;
  const offline = await ask();
  assert.equal(offline.mode, "local");
  assert.match(offline.fallbackDetail, /OPENROUTER_API_KEY/);
  assert.equal(mock.mock.callCount(), calls);
});

test("free router recovers once from reasoning exhausting the output budget", async t => {
  process.env.RISK_OPS_PROVIDER = "openrouter";
  process.env.OPENROUTER_API_KEY = "test-router-only";
  process.env.OPENROUTER_MODEL = "openrouter/free";
  const snapshot = getCaseSnapshot("CASE-02", "2026-11-20T11:20:00+07:00");
  const ask = () => investigate(snapshot, "W201 nhận bao nhiêu ngày 06/11?", investigationProvider());
  const truncated = { model: "test/truncated", choices: [{ finish_reason: "length", message: {content: null} }] };
  let recover = true;
  const requests = [];
  t.mock.method(globalThis, "fetch", async (_url, opts) => {
    const body = JSON.parse(opts.body);
    requests.push({body, signal: opts.signal});
    if (!recover || requests.length === 1) return Response.json(truncated);
    const {facts} = JSON.parse(body.messages[1].content);
    return Response.json({ model: "test/recovered", choices: [{finish_reason: "stop",
      message: {content: JSON.stringify({keys: [facts[0].key]})} }] });
  });
  const recovered = await ask();
  assert.equal(recovered.model, "test/recovered");
  assert.equal(recovered.mode, "openrouter");
  assert.equal(requests.length, 2);
  assert.equal(requests[0].body.reasoning.effort, "none");
  assert.deepEqual(requests[1].body.messages, requests[0].body.messages);
  assert.ok(requests[1].body.max_tokens > requests[0].body.max_tokens);
  assert.equal(requests[0].signal, requests[1].signal);
  recover = false;
  const fallback = await ask();
  assert.equal(requests.length, 4);
  assert.equal(fallback.mode, "local");
  assert.match(fallback.fallbackDetail, /token/);
  assert.equal(fallback.findings[0].evidenceIds.length, 19);
});

test("free router retries without the reasoning override only for incompatible routes", async t => {
  process.env.RISK_OPS_PROVIDER = "openrouter";
  process.env.OPENROUTER_API_KEY = "test-router-only";
  process.env.OPENROUTER_MODEL = "openrouter/free";
  const requests = [];
  const mock = t.mock.method(globalThis, "fetch", async (_url, opts) => {
    requests.push(JSON.parse(opts.body));
    if (requests.length === 1) return Response.json({error: {
      message: "Reasoning is mandatory for this endpoint and cannot be disabled."
    }}, {status: 400});
    return Response.json({model: "test/reasoning-required", choices: [
      {finish_reason: "stop", message: {content: '{"keys":[]}' }}
    ]});
  });
  const snapshot = getCaseSnapshot("CASE-02", "2026-11-20T11:20:00+07:00");
  const ask = () => investigate(snapshot, "W201 nhận bao nhiêu ngày 06/11?", investigationProvider());
  const answer = await ask();
  assert.equal(answer.model, "test/reasoning-required");
  assert.equal(requests.length, 2);
  assert.equal(requests[1].reasoning, undefined);
  assert.ok(requests[1].max_tokens > requests[0].max_tokens);
  mock.mock.mockImplementation(async () => Response.json({error: {message: "Invalid model"}}, {status: 400}));
  assert.equal((await ask()).mode, "local");
  assert.equal(mock.mock.callCount(), 3);
});
