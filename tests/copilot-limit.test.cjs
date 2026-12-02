const {test} = require("node:test");
const assert = require("node:assert/strict");
const {createCopilotLimit, checkCopilotLimit} = require("../src/lib/risk-ops/copilot-limit.ts");

test("hạn mức từng khách và tổng, lượt bị từ chối không chiếm chỗ khách khác", () => {
  const allow = createCopilotLimit();
  for (let user = 0; user < 5; user++) {
    for (let i = 0; i < 12; i++) assert.equal(allow(String(user), 59_000), true);
    assert.equal(allow(String(user), 59_999), false);
  }
  assert.equal(allow("new", 59_999), false);
  assert.equal(allow("0", 60_000), true);
});

test("kho đếm chung phân biệt cho phép, hết lượt và lỗi kho", async t => {
  process.env.UPSTASH_REDIS_REST_URL = "https://store.invalid";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-only";
  const headers = new Headers();
  const mock = t.mock.method(globalThis, "fetch", async (_url, options) => {
    const [cmd, , keys, client, total, perClient, totalLimit] = JSON.parse(options.body);
    assert.equal(cmd, "EVAL");
    assert.equal(keys, 2);
    assert.notEqual(client, total);
    // A request without the internal secret is a public client: 5 per IP, 60 shared total.
    assert.deepEqual([perClient, totalLimit], [5, 60]);
    return Response.json({result:1});
  });
  assert.equal((await checkCopilotLimit(headers)).allowed, true);
  mock.mock.mockImplementation(async () => Response.json({result:0}));
  const denied = await checkCopilotLimit(headers);
  assert.equal(denied.allowed, false);
  assert.ok(denied.retryAfter > 0 && denied.retryAfter <= 60);
  mock.mock.mockImplementation(async () => Response.json({error:"unavailable"}));
  await assert.rejects(checkCopilotLimit(headers));
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  await assert.rejects(checkCopilotLimit(headers));
});
