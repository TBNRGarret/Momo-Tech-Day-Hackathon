// Browser check that the public demo shows real Bedrock results (AT-7).
// EXPECT_BEDROCK=1 DEMO_BASE_URL=https://momo-tech-day-hackathon.vercel.app node --test tests/e2e/hybrid.cjs
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

const baseURL = process.env.DEMO_BASE_URL || "http://127.0.0.1:3211";
const enabled = process.env.EXPECT_BEDROCK === "1";
// Label of the configured model, e.g. "Amazon Nova Pro" (EXPECT_MODEL_LABEL overrides).
const expectedModel = process.env.EXPECT_MODEL_LABEL || "Amazon Nova Pro";
let browser;
before(async () => { if (enabled) browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

test("Studio reasoning trace is produced by the configured Nova model", { skip: !enabled }, async () => {
  const context = await browser.newContext({ baseURL, locale: "vi-VN" });
  const page = await context.newPage();
  const evaluated = page.waitForResponse(r => r.url().endsWith("/api/evaluate") && r.status() === 200, { timeout: 30000 });
  await page.goto("/");
  const response = await evaluated;
  assert.equal(response.headers()["x-ai-upstream"], "ec2");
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
  assert.equal((await answered).headers()["x-ai-upstream"], "ec2");
  await page.getByText("AWS Bedrock · " + expectedModel).waitFor({ timeout: 30000 });
  await page.getByText(/W201 nhận 4\.750\.000đ/).waitFor();
  await context.close();
});
