// Browser check that the public demo shows real Bedrock results (AT-7).
// EXPECT_BEDROCK=1 DEMO_BASE_URL=https://momo-tech-day-hackathon.vercel.app node --test tests/e2e/hybrid.cjs
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

const baseURL = process.env.DEMO_BASE_URL || "http://127.0.0.1:3211";
const enabled = process.env.EXPECT_BEDROCK === "1";
// Label of the configured model, e.g. "Amazon Nova Pro" (EXPECT_MODEL_LABEL overrides).
const expectedModel = process.env.EXPECT_MODEL_LABEL || "Amazon Nova Pro";
// The Vercel front marks forwarded answers; set EXPECT_VIA_EC2=0 when testing the EC2 URL directly.
const viaEc2 = process.env.EXPECT_VIA_EC2 !== "0";
// EXPECT_ESCALATION=1: AI_ESCALATION_ENABLED=true on the host. EXPECT_ESCALATION=0: flag off.
const escalation = process.env.EXPECT_ESCALATION;
let browser;
before(async () => { if (enabled) browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

test("Studio reasoning trace is produced by the configured Nova model", { skip: !enabled }, async () => {
  const context = await browser.newContext({ baseURL, locale: "vi-VN" });
  const page = await context.newPage();
  const evaluated = page.waitForResponse(r => r.url().endsWith("/api/evaluate") && r.status() === 200, { timeout: 30000 });
  await page.goto("/");
  const response = await evaluated;
  if (viaEc2) assert.equal(response.headers()["x-ai-upstream"], "ec2");
  const label = page.getByTestId("engine-label");
  await label.filter({ hasText: expectedModel }).waitFor({ timeout: 30000 });
  console.log("engine label:", (await label.innerText()).trim());
  await context.close();
});

test("Risk Ops Copilot answers through AWS Bedrock and the configured Nova model", { skip: !enabled }, async () => {
  const context = await browser.newContext({ baseURL, locale: "vi-VN" });
  const page = await context.newPage();
  await page.goto("/risk-ops");
  await page.getByRole("button", { name: "CASE-02 W201", exact: true }).click();
  await page.getByRole("textbox", { name: "Câu hỏi điều tra" }).fill("W201 nhận bao nhiêu ngày 06/11?");
  const answered = page.waitForResponse(r => r.url().endsWith("/api/investigate"), { timeout: 30000 });
  await page.getByRole("button", { name: "Gửi câu hỏi", exact: true }).click();
  if (viaEc2) assert.equal((await answered).headers()["x-ai-upstream"], "ec2");
  await page.getByText("AWS Bedrock · " + expectedModel).waitFor({ timeout: 30000 });
  await page.getByText(/W201 nhận 4\.750\.000đ/).waitFor();
  await context.close();
});

// ---------- Guarded AI escalation: these scenarios need real Bedrock; a silent fallback fails them ----------
const onlinePreset = "4. Bạn quen qua mạng nhờ chuyển tiền vé";
const forPreset = (route, name) => (r) => r.url().endsWith(route) && r.status() === 200 && (r.request().postData() ?? "").includes(name);
function assertRealBedrock(engine, what) {
  assert.equal(engine?.provider, "bedrock", what + ": answered by Bedrock, not the local rules");
  assert.equal(engine.fallbackReason, undefined, what + ": no fallback");
  assert.match(engine.modelId ?? "", /nova-pro/, what + ": Nova Pro");
  if (viaEc2) assert.equal(engine.via, "ec2", what + ": forwarded to EC2");
}

test("preset 4: real Nova Pro raises a level-1 transfer to a precautionary question, never a hold", { skip: !enabled || escalation !== "1" }, async () => {
  const context = await browser.newContext({ baseURL, locale: "vi-VN" });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto("/");
  const evaluated = page.waitForResponse(forPreset("/api/evaluate", "DAVID NGUYEN"), { timeout: 30000 });
  const asked = page.waitForResponse(forPreset("/api/socratic", "DAVID NGUYEN"), { timeout: 45000 });
  await page.getByRole("button", { name: onlinePreset, exact: true }).click();
  const evaluation = await (await evaluated).json();
  assertRealBedrock(evaluation.engine, "evaluate");
  assert.equal(evaluation.engine.escalation.ruleLevel, 1, "the rules alone give level 1");
  assert.ok(evaluation.engine.recommendedLevel >= 2, "Nova recommends at least a question");
  assert.equal(evaluation.engine.escalation.escalated, true);
  assert.equal(evaluation.engine.escalation.reason, "escalated_to_question");
  assert.ok(evaluation.engine.escalation.signals.length >= 1);
  assert.equal(evaluation.level, 2, "capped at the question, never a hold");
  const socratic = await (await asked).json();
  assert.equal(socratic.engine.precautionary, true);
  assertRealBedrock(socratic.engine, "socratic");
  await page.getByText("Câu hỏi phòng ngừa trước khi chuyển", { exact: true }).waitFor();
  await page.getByText(/không phải kết luận rằng giao dịch là lừa đảo/).waitFor();
  // No automatic hold: the sender can answer and continue.
  assert.equal(await page.getByRole("button", { name: "Chuyển tiền đang tạm hoãn", exact: true }).count(), 0);
  const proceed = page.getByRole("button", { name: "Tôi hiểu rủi ro và xác nhận tự chịu trách nhiệm", exact: true });
  assert.equal(await proceed.isDisabled(), true);
  await page.getByRole("button", { name: /Đã xác thực và quen biết người nhận ngoài đời/ }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await proceed.click();
  await page.getByText("Đã xác nhận giao dịch mô phỏng.", { exact: true }).waitFor();
  await context.close();
});

test("clean preset stays at level 0 with real Nova Pro and the escalation layer active", { skip: !enabled || escalation !== "1" }, async () => {
  const context = await browser.newContext({ baseURL, locale: "vi-VN" });
  const page = await context.newPage();
  await page.goto("/");
  const evaluated = page.waitForResponse(forPreset("/api/evaluate", "TRAN THI MAI"), { timeout: 30000 });
  await page.getByRole("button", { name: "3. Giao dịch người quen bình thường", exact: true }).click();
  const evaluation = await (await evaluated).json();
  assertRealBedrock(evaluation.engine, "evaluate");
  assert.equal(evaluation.level, 0);
  assert.equal(evaluation.engine.escalation.escalated, false);
  await page.getByRole("button", { name: "Xác nhận chuyển tiền ngay", exact: true }).waitFor({ timeout: 30000 });
  await context.close();
});

test("flag off: preset 4 keeps the rule level 1 even though Nova Pro is answering", { skip: !enabled || escalation !== "0" }, async () => {
  const context = await browser.newContext({ baseURL, locale: "vi-VN" });
  const page = await context.newPage();
  await page.goto("/");
  const evaluated = page.waitForResponse(forPreset("/api/evaluate", "DAVID NGUYEN"), { timeout: 30000 });
  await page.getByRole("button", { name: onlinePreset, exact: true }).click();
  const evaluation = await (await evaluated).json();
  assertRealBedrock(evaluation.engine, "evaluate");
  assert.equal(evaluation.level, 1);
  assert.deepEqual([evaluation.engine.escalation.escalated, evaluation.engine.escalation.reason], [false, "flag_off"]);
  await page.getByRole("button", { name: "Tôi đã kiểm tra & Tiếp tục", exact: true }).waitFor({ timeout: 30000 });
  await context.close();
});
