// Vercel -> EC2 hybrid: inbound authentication, per-source limits and the forwarder.
const { test, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const { inboundSource, upstreamTarget, upstreamSecret, forwardAI } = require("../src/lib/ai/upstream.ts");
const { checkStudioLimit, checkCopilotLimit } = require("../src/lib/risk-ops/copilot-limit.ts");

const SECRET = "test-secret-" + "x".repeat(40);
const headers = (init) => new Headers(init);

beforeEach(() => {
  process.env.AI_UPSTREAM_SECRET = SECRET;
  delete process.env.AI_UPSTREAM_URL;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.VERCEL;
  delete process.env.TRUST_PROXY;
});

test("inbound: correct secret is the Vercel front with a trusted client IP", () => {
  const id = "2f1c3c1e-8d4e-4b6a-9a51-0c6a1f0b9e11";
  const got = inboundSource(headers({ authorization: "Bearer " + SECRET, "x-cs-client-ip": "203.0.113.7", "x-cs-request-id": id }));
  assert.deepEqual(got, { source: "vercel", clientIp: "203.0.113.7", requestId: id });
  const noIp = inboundSource(headers({ authorization: "Bearer " + SECRET, "x-cs-client-ip": "not-an-ip", "x-cs-request-id": "x; rm -rf" }));
  assert.deepEqual(noIp, { source: "vercel", clientIp: "shared-vercel", requestId: undefined });
});

test("inbound: wrong, malformed or unconfigured secrets are invalid; no header is public", () => {
  assert.equal(inboundSource(headers({ authorization: "Bearer " + SECRET + "x" })).source, "invalid");
  assert.equal(inboundSource(headers({ authorization: "Basic abc" })).source, "invalid");
  assert.equal(inboundSource(headers({ authorization: "Bearer" })).source, "invalid");
  const forged = inboundSource(headers({ "x-cs-client-ip": "198.51.100.1" }));
  assert.deepEqual(forged, { source: "public" });
  delete process.env.AI_UPSTREAM_SECRET;
  assert.equal(inboundSource(headers({ authorization: "Bearer " + SECRET })).source, "invalid");
  process.env.AI_UPSTREAM_SECRET = "short-secret";
  assert.equal(upstreamSecret(), undefined);
  assert.equal(inboundSource(headers({ authorization: "Bearer short-secret" })).source, "invalid");
});

test("forwarding target: HTTPS only (loopback http allowed), secret >= 32 chars", () => {
  process.env.AI_UPSTREAM_URL = "https://54-210-18-44.sslip.io";
  assert.deepEqual(upstreamTarget(), { origin: "https://54-210-18-44.sslip.io", host: "54-210-18-44.sslip.io", secret: SECRET });
  process.env.AI_UPSTREAM_URL = "http://127.0.0.1:3301";
  assert.equal(upstreamTarget().origin, "http://127.0.0.1:3301");
  for (const bad of ["http://54.210.18.44", "https://user:pw@host.example", "https://host.example/api", "ftp://host", "not a url"]) {
    process.env.AI_UPSTREAM_URL = bad;
    assert.equal(upstreamTarget(), undefined, bad);
  }
  process.env.AI_UPSTREAM_URL = "https://54-210-18-44.sslip.io";
  process.env.AI_UPSTREAM_SECRET = "too-short";
  assert.equal(upstreamTarget(), undefined);
});

test("studio limits: public 10/min/IP, trusted 40/min/IP, separate buckets", () => {
  const pub = { tier: "public", client: "192.0.2.10" };
  for (let i = 0; i < 10; i++) assert.equal(checkStudioLimit(pub), true, "public " + i);
  assert.equal(checkStudioLimit(pub), false);
  const trusted = { tier: "trusted", client: "192.0.2.10" };
  for (let i = 0; i < 40; i++) assert.equal(checkStudioLimit(trusted), true, "trusted " + i);
  assert.equal(checkStudioLimit(trusted), false);
});

test("copilot limits: public 5/min/IP, trusted 12/min/IP", async () => {
  const h = headers();
  const pub = { tier: "public", client: "192.0.2.20" };
  for (let i = 0; i < 5; i++) assert.equal((await checkCopilotLimit(h, pub)).allowed, true);
  const denied = await checkCopilotLimit(h, pub);
  assert.equal(denied.allowed, false);
  assert.ok(denied.retryAfter > 0 && denied.retryAfter <= 60);
  const trusted = { tier: "trusted", client: "192.0.2.20" };
  for (let i = 0; i < 12; i++) assert.equal((await checkCopilotLimit(h, trusted)).allowed, true);
  assert.equal((await checkCopilotLimit(h, trusted)).allowed, false);
});

test("forwardAI: secret only in the outgoing Authorization header, never in results or logs", async (t) => {
  const logs = [];
  t.mock.method(console, "log", (line) => logs.push(String(line)));
  let sent;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    sent = { url, opts };
    return Response.json({ level: 2, engine: { provider: "bedrock" } });
  });
  const target = { origin: "https://ec2.example", host: "ec2.example", secret: SECRET };
  const result = await forwardAI(target, "/api/evaluate", { a: 1 }, "203.0.113.9", 1000);
  assert.equal(result.ok, true);
  assert.equal(sent.url, "https://ec2.example/api/evaluate");
  assert.equal(sent.opts.headers.Authorization, "Bearer " + SECRET);
  assert.equal(sent.opts.headers["x-cs-client-ip"], "203.0.113.9");
  assert.equal(sent.opts.redirect, "error");
  assert.equal(sent.opts.cache, "no-store");
  assert.match(sent.opts.headers["x-cs-request-id"], /^[0-9a-f-]{36}$/);
  assert.doesNotMatch(JSON.stringify(result), new RegExp(SECRET));
  assert.doesNotMatch(logs.join("\n"), new RegExp(SECRET));
  assert.match(logs.join("\n"), /"event":"upstream.call"/);
  const noIp = await forwardAI(target, "/api/evaluate", {}, "shared", 1000);
  assert.equal(noIp.ok, true);
  assert.equal(sent.opts.headers["x-cs-client-ip"], undefined);
});

test("forwardAI: failure mapping and 400/429 passthrough", async (t) => {
  t.mock.method(console, "log", () => {});
  const target = { origin: "https://ec2.example", host: "ec2.example", secret: SECRET };
  const fetchMock = t.mock.method(globalThis, "fetch", async () => new Response("x", { status: 500 }));
  const call = () => forwardAI(target, "/api/evaluate", {}, undefined, 200);
  assert.deepEqual([(await call()).reason, (await call()).status], ["server", 500]);
  fetchMock.mock.mockImplementation(async () => Response.json({ error: "no" }, { status: 401 }));
  assert.equal((await call()).reason, "auth");
  fetchMock.mock.mockImplementation(async () => new Response("<html>", { status: 200 }));
  assert.equal((await call()).reason, "invalid_json");
  fetchMock.mock.mockImplementation(async () => { throw new TypeError("fetch failed"); });
  assert.equal((await call()).reason, "network");
  fetchMock.mock.mockImplementation((_url, opts) => new Promise((_resolve, reject) => {
    opts.signal.addEventListener("abort", () => reject(opts.signal.reason));
  }));
  assert.equal((await call()).reason, "timeout");
  fetchMock.mock.mockImplementation(async () => Response.json({ error: "Payload không hợp lệ." }, { status: 400 }));
  const bad = await call();
  assert.deepEqual([bad.ok, bad.status, bad.json.error], [true, 400, "Payload không hợp lệ."]);
  fetchMock.mock.mockImplementation(async () => Response.json({ error: "limit" }, { status: 429, headers: { "Retry-After": "17" } }));
  const limited = await call();
  assert.deepEqual([limited.ok, limited.status, limited.retryAfter], [true, 429, "17"]);
});
