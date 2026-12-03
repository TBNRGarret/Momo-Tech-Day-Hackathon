// Close-up shots of preset 4 for slide 6: the phone question and the analyst's level line.
const { chromium } = require("playwright-core");
const path = require("path");
const base = process.argv[2] || "http://127.0.0.1:3000";
const out = path.join(__dirname, "img");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "vi-VN" });
  page.setDefaultTimeout(30000);
  await page.goto(base + "/");
  await page.getByRole("button", { name: "4. Bạn quen qua mạng nhờ chuyển tiền vé", exact: true }).click();
  await page.getByText(/AI nâng từ mức 1 lên mức 2/).waitFor();
  await page.getByText("Câu hỏi phòng ngừa trước khi chuyển", { exact: true }).waitFor();
  await page.waitForTimeout(1500);
  const panel = page.locator('section[aria-labelledby="studio-analysis"]');
  await panel.locator("dl").screenshot({ path: path.join(out, "p4-level.png") });
  const reasoning = panel.locator("div.px-5.py-4").filter({ has: page.getByText("Lập luận của trợ lý AI", { exact: true }) });
  await reasoning.screenshot({ path: path.join(out, "p4-reasoning.png") });
  const widget = page.locator("div.rounded-xl").filter({ has: page.getByText("Câu hỏi phòng ngừa trước khi chuyển", { exact: true }) }).last();
  await widget.screenshot({ path: path.join(out, "p4-question.png") });
  console.log("saved p4 shots");
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
