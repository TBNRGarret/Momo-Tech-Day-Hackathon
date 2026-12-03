// Captures the product screenshots used in the slide deck (2x scale, light UI).
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const base = process.argv[2] || "http://127.0.0.1:3000";
const out = path.join(__dirname, "img");
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "vi-VN" });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const section = (text) => page.locator("section").filter({ has: page.getByRole("heading", { name: text, exact: true }) }).first();
  const shot = async (locator, name) => { await locator.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await locator.screenshot({ path: path.join(out, name + ".png") }); console.log("saved", name); };

  // Risk Ops · W101 at 11:09: flow panel and the matching order
  await page.goto(base + "/risk-ops");
  await button("CASE-01 W101").click();
  await button("11:09").click();
  await shot(page.getByRole("region", { name: "Dòng tiền trong ngày" }), "flow-w101");
  await shot(page.locator("#don-hang"), "order-w101");

  // Copilot on W201 with the 19 sources open
  await button("CASE-02 W201").click();
  await page.getByRole("textbox", { name: "Câu hỏi điều tra" }).fill("W201 nhận bao nhiêu ngày 06/11?");
  await button("Gửi câu hỏi").click();
  await page.getByText(/W201 nhận 4\.750\.000đ/).waitFor();
  await page.getByText("Bằng chứng gốc (19)", { exact: true }).click();
  await shot(section("Copilot điều tra"), "copilot-w201");

  // 11:20: the report and the analyst checklist, then approval
  await button("11:20").click();
  await shot(page.locator("#trinh-bao"), "report-w408");
  await page.getByLabel("Căn cứ riêng cho người gửi tiếp theo").fill("W408 khớp giao dịch; các nguồn khác cùng chuyển về đích chưa được xác minh.");
  await page.getByLabel("Thời hạn cảnh báo").selectOption("15");
  await shot(section("Quyết định của chuyên viên"), "decision-w201");
  await button("Phê duyệt cảnh báo W201").click();
  await page.getByText("Đã ghi lúc 11:20 · Phê duyệt cảnh báo W201", { exact: true }).waitFor();

  // Checkout 11:25: W201 with the question, W101 plain
  await page.goto(base + "/checkout?wallet=W201");
  await button("Dừng để kiểm tra").waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, "checkout-w201.png"), clip: { x: 780, y: 90, width: 440, height: 800 } });
  await page.goto(base + "/checkout?wallet=W101");
  await button("Xác nhận chuyển tiền mô phỏng").waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, "checkout-w101.png"), clip: { x: 780, y: 90, width: 440, height: 800 } });
  await page.goto(base + "/risk-ops");
  await button("Đặt lại phiên mô phỏng").click();

  // Studio · preset 4 escalated by the AI
  await page.goto(base + "/");
  const evaluated = page.waitForResponse((r) => r.url().endsWith("/api/evaluate") && (r.request().postData() ?? "").includes("DAVID"));
  await button("4. Bạn quen qua mạng nhờ chuyển tiền vé").click();
  const body = await (await evaluated).json();
  console.log("preset4", body.level, JSON.stringify(body.engine?.escalation));
  await page.getByText(/AI nâng từ mức 1 lên mức 2/).waitFor();
  await page.getByText("Câu hỏi phòng ngừa trước khi chuyển", { exact: true }).waitFor();
  await page.waitForTimeout(1500);
  await shot(page.locator("main > div.grid").last(), "studio-preset4");

  // Studio · preset 1 after the coerced answer (rule hold)
  await button("1. Giả danh Công an dọa bắt").click();
  await page.getByRole("button", { name: /Đúng, tôi đang nghe điện thoại/ }).click();
  await button("Chuyển tiền đang tạm hoãn").waitFor();
  await page.waitForTimeout(800);
  await shot(page.locator("main > div.grid").last(), "studio-preset1-hold");
  await button("Hủy lệnh mô phỏng").click();

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
