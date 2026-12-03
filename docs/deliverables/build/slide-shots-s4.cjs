// Tight shot of the W201 approval checklist and reason field for slide 4.
const { chromium } = require("playwright-core");
const path = require("path");
const base = process.argv[2] || "http://127.0.0.1:3000";
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "vi-VN" });
  page.setDefaultTimeout(30000);
  await page.goto(base + "/risk-ops");
  await page.getByRole("button", { name: "Đặt lại phiên mô phỏng", exact: true }).click();
  await page.getByRole("button", { name: "CASE-02 W201", exact: true }).click();
  await page.getByRole("button", { name: "11:20", exact: true }).click();
  await page.getByLabel("Căn cứ riêng cho người gửi tiếp theo").fill("W408 khớp giao dịch; các nguồn khác cùng chuyển về đích chưa được xác minh.");
  await page.getByLabel("Thời hạn cảnh báo").selectOption("15");
  const top = await page.locator("fieldset").first().boundingBox();
  const bottom = await page.getByRole("button", { name: "Phê duyệt cảnh báo W201", exact: true }).boundingBox();
  await page.screenshot({ path: path.join(__dirname, "img", "checklist-w201.png"),
    clip: { x: top.x - 8, y: top.y - 14, width: top.width + 16, height: bottom.y + bottom.height - top.y + 28 } });
  console.log("saved checklist-w201");
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
