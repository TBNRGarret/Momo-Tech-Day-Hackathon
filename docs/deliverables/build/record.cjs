// Records one continuous ~3-minute silent take of the demo for a voiceover, following the video script.
// Writes work/video/cognitive-shield-raw.webm and work/video/cues.json (scene start times in seconds).
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");

const base = process.argv[2] || "http://127.0.0.1:3000";
const W = 1536, H = 864;
const outDir = path.join(__dirname, "..", "..", "..", "work", "video");
fs.mkdirSync(outDir, { recursive: true });

// Visible cursor and click ripple (headless video has no pointer of its own).
const cursorScript = `
(() => {
  const install = () => {
    if (document.getElementById("__rec_cursor")) return;
    const c = document.createElement("div");
    c.id = "__rec_cursor";
    c.style.cssText = "position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;transform:translate(-3px,-2px);transition:transform 60ms";
    c.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2l16 10.5-7 1.6 4.2 7.4-3 1.6-4.2-7.5L4 21z" fill="#0f172a" stroke="white" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(c);
    const pos = JSON.parse(sessionStorage.getItem("__rec_pos") || "[0,0]");
    c.style.left = pos[0] + "px"; c.style.top = pos[1] + "px";
    addEventListener("mousemove", (e) => { c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px"; sessionStorage.setItem("__rec_pos", JSON.stringify([e.clientX, e.clientY])); }, true);
    addEventListener("mousedown", (e) => {
      const r = document.createElement("div");
      r.style.cssText = "position:fixed;z-index:2147483646;pointer-events:none;width:34px;height:34px;border-radius:50%;border:3px solid #a50064;left:" + (e.clientX - 17) + "px;top:" + (e.clientY - 17) + "px;opacity:.9;transition:transform 450ms ease-out,opacity 450ms ease-out";
      document.documentElement.appendChild(r);
      requestAnimationFrame(() => { r.style.transform = "scale(1.8)"; r.style.opacity = "0"; });
      setTimeout(() => r.remove(), 500);
    }, true);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install); else install();
  new MutationObserver(install).observe(document, { childList: true, subtree: true });
})();`;

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: W, height: H }, locale: "vi-VN", recordVideo: { dir: outDir, size: { width: W, height: H } } });
  await context.addInitScript(cursorScript);
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const t0 = Date.now();
  const cues = [];
  const scene = (id, title) => { cues.push({ id, title, start: Number(((Date.now() - t0) / 1000).toFixed(1)) }); console.log(id, cues.at(-1).start + "s", title); };
  const wait = (ms) => page.waitForTimeout(ms);
  let mouse = [W / 2, H / 2];

  async function show(locator, block = "center") {
    await locator.first().evaluate((el, b) => el.scrollIntoView({ behavior: "smooth", block: b }), block);
    await wait(900);
  }
  async function point(locator) {
    const el = locator.first();
    await el.waitFor({ state: "visible" });
    let box = await el.boundingBox();
    if (!box || box.y < 70 || box.y + box.height > H - 20) { await show(el); box = await el.boundingBox(); }
    const x = box.x + Math.min(box.width / 2, 120), y = box.y + box.height / 2;
    await page.mouse.move(x, y, { steps: 28 });
    mouse = [x, y];
    await wait(250);
  }
  async function click(locator, after = 900) {
    await point(locator);
    await page.mouse.down(); await wait(70); await page.mouse.up();
    await wait(after);
  }
  async function type(locator, text) {
    await click(locator, 300);
    await page.keyboard.press("Control+A");
    await page.keyboard.type(text, { delay: 32 });
    await wait(500);
  }
  const button = (name) => page.getByRole("button", { name, exact: true });
  const link = (name) => page.getByRole("link", { name, exact: true });
  const text = (value) => page.getByText(value, { exact: true });

  // S1 · Problem: the coached victim at checkout (preset 1)
  await page.goto(base + "/");
  await page.mouse.move(mouse[0], mouse[1]);
  scene("S1", "Studio · preset 1, người gửi đang bị dẫn dắt qua điện thoại");
  await button("Tạm hoãn 15 phút").waitFor();
  await wait(1500);
  await show(page.getByRole("button", { name: /Đúng, tôi đang nghe điện thoại/ }), "center");
  await wait(5500);
  await show(page.locator("main"), "start");
  await wait(1500);

  // S2 · Two identical wallets; evidence separates them
  scene("S2", "Risk Ops · W101 khớp đơn áo, W201 hỏi Copilot");
  await click(link("Điều tra Risk Ops"), 2500);
  await point(page.getByRole("region", { name: "Dòng tiền trong ngày" }));
  await wait(3500);
  await click(page.locator("a.flow-source"), 1500);
  await show(page.locator("#don-hang"), "center");
  await wait(4000);
  await show(page.locator("main"), "start");
  await click(button("CASE-02 W201"), 2500);
  await type(page.getByRole("textbox", { name: "Câu hỏi điều tra" }), "W201 nhận bao nhiêu ngày 06/11?");
  await click(button("Gửi câu hỏi"), 500);
  await page.getByText(/W201 nhận 4\.750\.000đ/).waitFor();
  await show(page.getByText(/W201 nhận 4\.750\.000đ/), "center");
  await wait(3500);
  await click(text("Bằng chứng gốc (19)"), 1200);
  const receipts = page.getByRole("button", { name: /^TX-20261106-\d+-W\d+-W201$/ });
  await click(receipts.first(), 1500);
  await show(page.getByRole("article", { name: "Bằng chứng gốc" }), "center");
  await wait(3500);

  // S3 · 11:19 → 11:20, the report with a matching transaction, analyst approves
  scene("S3", "Risk Ops · 11:19 chưa có trình báo, 11:20 trình báo khớp giao dịch, chuyên viên phê duyệt");
  await show(page.locator("main"), "start");
  await click(button("11:19"), 2500);
  await click(button("11:20"), 1500);
  await show(page.locator("#trinh-bao"), "center");
  await wait(4500);
  const reason = page.getByLabel("Căn cứ riêng cho người gửi tiếp theo");
  await show(reason, "center");
  await wait(1500);
  await type(reason, "W408 khớp giao dịch; các nguồn khác cùng chuyển về đích chưa được xác minh.");
  await point(page.getByLabel("Thời hạn cảnh báo"));
  await page.getByLabel("Thời hạn cảnh báo").selectOption("15");
  await wait(800);
  await click(button("Phê duyệt cảnh báo W201"), 1200);
  await text("Đã ghi lúc 11:20 · Phê duyệt cảnh báo W201").waitFor();
  await wait(2500);

  // S4 · The next sender: W201 gets a question, the same order to W101 goes through
  scene("S4", "Checkout 11:25 · W201 có câu hỏi, W101 xác nhận thông thường, dừng để kiểm tra");
  await click(link("Mở lệnh chờ lúc 11:25 →"), 2000);
  await button("Dừng để kiểm tra").waitFor();
  await point(text("Cảnh báo nạp tiền làm nhiệm vụ"));
  await wait(5000);
  const recipient = (id) => page.getByRole("navigation", { name: "Ví nhận đối chứng" }).getByRole("link", { name: id });
  await click(recipient("W101"), 4500);
  await click(recipient("W201"), 2500);
  await click(button("Dừng để kiểm tra"), 1000);
  await text("Đã dừng để kiểm tra · Tiền chưa chuyển.").waitFor();
  await wait(3500);

  // S5 · Studio: rules decide; the AI only adds a question
  scene("S5", "Studio · preset 1 tạm hoãn khi người gửi xác nhận bị dẫn dắt");
  await click(link("Mô phỏng chuyển tiền"), 2500);
  await show(page.getByRole("button", { name: /Đúng, tôi đang nghe điện thoại/ }), "center");
  await click(page.getByRole("button", { name: /Đúng, tôi đang nghe điện thoại/ }), 800);
  await button("Chuyển tiền đang tạm hoãn").waitFor();
  await show(button("Chuyển tiền đang tạm hoãn"), "center");
  await wait(4000);
  await show(page.locator("main"), "start");
  scene("S5b", "Studio · preset 4, bộ luật mức 1, AI thêm câu hỏi phòng ngừa");
  await click(button("4. Bạn quen qua mạng nhờ chuyển tiền vé"), 1500);
  await text("Câu hỏi phòng ngừa trước khi chuyển").waitFor();
  await page.getByText(/AI nâng từ mức 1 lên mức 2/).waitFor();
  await page.mouse.move(W - 40, 300, { steps: 20 });
  await page.evaluate(() => window.scrollTo({ top: 330, behavior: "smooth" }));
  await wait(7000);
  await point(page.getByText(/AI nâng từ mức 1 lên mức 2/));
  await wait(3000);
  await point(text("Câu hỏi phòng ngừa trước khi chuyển"));
  await wait(4000);
  await show(page.locator("main"), "start");
  scene("S5c", "Studio · preset 3, giao dịch quen biết đi thẳng");
  await click(button("3. Giao dịch người quen bình thường"), 1500);
  await show(button("Xác nhận chuyển tiền ngay"), "center");
  await point(button("Xác nhận chuyển tiền ngay"));
  await wait(4000);

  // S6 · Measured results
  scene("S6", "Kết quả đánh giá AI");
  await show(page.locator("main"), "start");
  await click(button("Kết quả đánh giá AI"), 4500);
  const body = page.getByRole("dialog").locator("div.overflow-y-auto");
  for (const top of [260, 520, 900]) {
    await body.evaluate((el, t) => el.scrollTo({ top: t, behavior: "smooth" }), top);
    await wait(4500);
  }
  await click(button("Đóng"), 1200);

  // S7 · Close on the precautionary question
  scene("S7", "Kết · câu hỏi phòng ngừa ở preset 4");
  await click(button("4. Bạn quen qua mạng nhờ chuyển tiền vé"), 1500);
  await text("Câu hỏi phòng ngừa trước khi chuyển").waitFor();
  await show(text("Câu hỏi phòng ngừa trước khi chuyển"), "center");
  await page.mouse.move(W - 40, H - 40, { steps: 20 });
  await wait(9000);
  scene("END", "Hết");

  const video = page.video();
  await context.close();
  const target = path.join(outDir, "cognitive-shield-raw.webm");
  if (fs.existsSync(target)) fs.unlinkSync(target);
  fs.renameSync(await video.path(), target);
  fs.writeFileSync(path.join(outDir, "cues.json"), JSON.stringify(cues, null, 1));
  await browser.close();
  console.log("saved", target);
})().catch((e) => { console.error(e); process.exit(1); });
