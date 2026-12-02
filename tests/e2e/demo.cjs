const { test, before, after, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

const baseURL = process.env.DEMO_BASE_URL || "http://127.0.0.1:3211";
let browser, context, page;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });
// Remote runs (Vercel cold start + Bedrock) may need a longer wait; the gap keeps
// a full run within the strict per-IP limits of the public EC2 backup URL.
const timeoutMs = Number(process.env.DEMO_TIMEOUT_MS) || 8000;
const gapMs = Number(process.env.DEMO_TEST_GAP_MS) || 0;
beforeEach(async () => {
  context = await browser.newContext({ baseURL, locale: "vi-VN" });
  page = await context.newPage();
  page.setDefaultTimeout(timeoutMs);
});
afterEach(async () => {
  await context?.close();
  if (gapMs) await new Promise(resolve => setTimeout(resolve, gapMs));
});

const button = name => page.getByRole("button", { name, exact: true });
const link = name => page.getByRole("link", { name, exact: true });
const text = value => page.getByText(value, { exact: true });
const openOrder = () => link("Mở lệnh chờ lúc 11:25 →").click();
const backToCase = () => link("Quay về hồ sơ Risk Ops").click();
const plain = () => button("Xác nhận chuyển tiền mô phỏng");
const stop = () => button("Dừng để kiểm tra");
const grant = () => button("Phê duyệt cảnh báo W201");
async function approveFor(minutes) {
  assert.equal(await grant().isDisabled(), true);
  await page.getByLabel("Căn cứ riêng cho người gửi tiếp theo").fill("W408 khớp giao dịch, các nguồn khác cùng chuyển về đích chưa được xác minh.");
  await page.getByLabel("Thời hạn cảnh báo").selectOption(String(minutes));
  await grant().click();
}
const recipient = id => page.getByRole("navigation", { name: "Ví nhận đối chứng" }).getByRole("link", { name: id }).click();

async function checkOrder(wallet, warned) {
  await page.getByRole("definition").filter({ hasText: new RegExp("^" + wallet + "$") }).waitFor();
  await (warned ? stop() : plain()).waitFor();
  assert.deepEqual(await page.locator("main dd").allTextContents(), ["W900", wallet, "thanh toan", "PT-2011-01"]);
  assert.equal(await page.getByRole("heading", {name:"5.000.000đ"}).count(), 1);
  assert.equal(await text("Cảnh báo nạp tiền làm nhiệm vụ").isVisible(), warned);
  assert.equal(await plain().isVisible(), !warned);
}

test("trình báo → phê duyệt → W201/W101 → dừng, tải lại, reset và diễn lại", async () => {
  await page.goto("/risk-ops");
  await button("CASE-02 W201").click();
  await button("Mở rộng điều tra D201").click();
  await text("Đã ghi lúc 11:09 · Mở rộng điều tra D201").waitFor();
  await button("11:19").click();
  assert.equal(await grant().count(), 0);
  assert.equal(await page.getByRole("heading", {name:/RP-2011-01/}).count(), 0);
  await button("11:20").click();
  await page.getByRole("heading", { name: /RP-2011-01.*11:20/ }).waitFor();
  await text("Đối chiếu bằng chứng (6)").click();
  await text("TX-20261120-0837-W408-W201").filter({visible: true}).first().waitFor();

  // Run twice in this same browser context. Only the app's reset separates the two runs.
  for (let take = 1; take <= 2; take++) {
    await openOrder();
    await checkOrder("W201", false);
    await backToCase();
    await button("11:20").click();
    await approveFor(15);
    await text("Đã ghi lúc 11:20 · Phê duyệt cảnh báo W201").waitFor();
    assert.equal(await grant().count(), 0);
    await openOrder();
    await checkOrder("W201", true);
    await recipient("W101");
    await checkOrder("W101", false);
    await plain().click();
    await text("Đã xác nhận lệnh trong mô phỏng.").waitFor();
    await recipient("W201");
    await checkOrder("W201", true);
    await stop().click();
    await text("Đã dừng để kiểm tra · Tiền chưa chuyển.").waitFor();
    await page.reload();
    await text("Đã dừng để kiểm tra · Tiền chưa chuyển.").waitFor();
    await backToCase();
    await text("PT-2011-01 · Đã dừng để kiểm tra · Tiền chưa chuyển.").waitFor();
    await button("Đặt lại phiên mô phỏng").click();
    await text("PT-2011-01 · Chờ người gửi xác nhận.").waitFor();
    await page.reload();
    await button("11:20").click();
    await grant().waitFor();
    assert.equal(await page.getByText(/Đã ghi lúc/).count(), 0);
    await openOrder();
    await checkOrder("W201", false);
    await recipient("W101");
    await checkOrder("W101", false);
    await recipient("W201");
    await backToCase();
    await button("11:20").click();
  }
});

test("số tiền dao động · duyệt W201 rồi đổi sang W101 và ca gốc", async () => {
  await page.goto("/risk-ops");
  await page.getByLabel("Số tiền các khoản thu").selectOption("varied");
  await button("CASE-02 W201").click();
  await button("11:20").click();
  await openOrder();
  await checkOrder("W201", false);
  await backToCase();
  assert.equal(await page.getByLabel("Số tiền các khoản thu").inputValue(), "varied");
  await button("11:20").click();
  await approveFor(15);
  await text("Đã ghi lúc 11:20 · Phê duyệt cảnh báo W201").waitFor();
  await openOrder();
  await checkOrder("W201", true);
  await recipient("W101");
  await checkOrder("W101", false);
  await backToCase();
  assert.equal(await page.getByLabel("Số tiền các khoản thu").inputValue(), "varied");
  await text("Khớp số tiền và ví nhận").waitFor();
  await page.getByLabel("Số tiền các khoản thu").selectOption("fixed");
  await button("CASE-02 W201").click();
  await openOrder();
  await checkOrder("W201", false);
});

test("hộ kinh doanh được xác minh muộn và thu hồi cảnh báo trước khi chuyển", async () => {
  await page.goto("/risk-ops"); await button("CASE-02 W201").click(); await button("11:20").click();
  assert.equal(await page.getByRole("heading",{name:"HKD-W201-D201"}).count(),0);
  await approveFor(15); await button("11:23").click();
  await page.getByRole("heading",{name:"HKD-W201-D201"}).waitFor();
  await page.getByRole("heading",{name:/RP-2011-01/}).waitFor();
  await button("11:24").click(); await button("Thu hồi cảnh báo W201").click();
  await text("Đã thu hồi lúc 11:24").waitFor(); await openOrder(); await checkOrder("W201",false);
});

test("đối chiếu chứng từ và từng nguồn dùng trên slide", async () => {
  await page.goto("/risk-ops");
  await button("10:59").click();
  for (const name of ["CASE-01 W101", "CASE-02 W201"]) {
    await button(name).click();
    await text("12.000.000 ₫").first().waitFor();
    assert.equal(await page.locator("dt").filter({hasText:"Ví gửi trong ngày"}).locator("..").locator("dd").innerText(), "48");
  }
  await button("CASE-01 W101").click();
  await button("11:09").click();
  await text("Khớp số tiền và ví nhận").waitFor();
  await page.getByLabel("Ẩn chứng từ").check();
  const ask = async question => {
    await page.getByRole("textbox",{name:"Câu hỏi điều tra"}).fill(question);
    await button("Gửi câu hỏi").click();
    await page.getByRole("heading",{name:question, exact:true}).waitFor();
  };
  await ask("Có hóa đơn nào xác nhận khoản chi không?");
  await page.getByText(/Cần chứng từ liên kết/).waitFor();
  assert.doesNotMatch(await page.locator("main").innerText(), /DH-2011/);
  await button("CASE-02 W201").click();
  await ask("W201 nhận bao nhiêu ngày 06/11?");
  await page.getByText(/W201 nhận 4\.750\.000đ/).waitFor();
  await text("Bằng chứng gốc (19)").click();
  const receipts = page.getByRole("button",{name:/^TX-20261106-\d+-W\d+-W201$/});
  assert.equal(await receipts.count(), 19);
  const id = await receipts.first().innerText();
  await receipts.first().click();
  await page.getByRole("heading",{name:id, exact:true}).waitFor();
  await text("Đích D201 · 3 ví gửi").click();
  for (const wallet of ["W201", "W202", "W203"]) {
    await page.locator("summary").filter({hasText:new RegExp("^" + wallet + " → D201 ·")}).click();
  }
});

test("đổi hồ sơ trong lúc Copilot chờ trả lời", async () => {
  await page.goto("/risk-ops");
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const started = page.waitForRequest(r => r.url().endsWith("/api/investigate"));
  await page.route("**/api/investigate", async route => {
    await gate;
    await route.continue().catch(() => {}); // The old case may already have aborted its request.
  });
  const question = "Điều gì ủng hộ giả thuyết thu hộ?";
  await button(question).click();
  try {
    await started;
    await text("Đang đối chiếu bằng chứng…").waitFor();
    await button("CASE-02 W201").click();
  } finally { release(); }
  await page.unrouteAll({behavior:"wait"});
  await button("Những ví nào cùng chuyển về một đích?").click();
  await page.getByText(/W201, W202, W203 chuyển về D201/).waitFor();
  assert.equal(await page.getByRole("heading", {name:question, exact:true}).count(), 0);
});

test("ba preset độc lập ở Studio", async () => {
  await page.goto("/");
  for (const [name, receiver, clean] of [
    ["1. Giả danh Công an dọa bắt", "NGUYEN VAN X", false],
    ["2. Bẫy việc làm nạp hoa hồng", "CONG TY TNHH PHU THINH", false],
    ["3. Giao dịch người quen bình thường", "TRAN THI MAI", true],
  ]) {
    const evaluated = page.waitForResponse(r => r.url().endsWith("/api/evaluate") && r.status() === 200);
    const inquiry = clean ? null : page.waitForResponse(r => r.url().endsWith("/api/socratic") && r.status() === 200);
    await button(name).click();
    await Promise.all([evaluated, inquiry]);
    await text(receiver).waitFor();
    await (clean ? button("Xác nhận chuyển tiền ngay") : button("Tạm hoãn 15 phút")).waitFor();
  }
});

test("Studio giữ đúng lệnh trong 15 phút, kể cả đổi preset và tải lại", async () => {
  await page.clock.install();
  await page.goto("/");
  const bypass = button("Tôi hiểu rủi ro và xác nhận tự chịu trách nhiệm");
  assert.equal(await bypass.isEnabled(), false);
  await page.getByRole("button", {name: /Đúng, tôi đang nghe điện thoại/}).click();
  const locked = button("Chuyển tiền đang tạm hoãn");
  await locked.waitFor();
  assert.equal(await locked.isEnabled(), false);
  await button("3. Giao dịch người quen bình thường").click();
  await button("Xác nhận chuyển tiền ngay").click();
  await text("Đã xác nhận giao dịch mô phỏng.").waitFor();
  await button("1. Giả danh Công an dọa bắt").click();
  await page.reload();
  await locked.waitFor();
  await page.clock.fastForward(14 * 60_000);
  assert.equal(await locked.isEnabled(), false);
  await page.clock.fastForward(60_000);
  const resume = button("Xác nhận lại sau thời gian tạm hoãn");
  await resume.waitFor();
  page.once("dialog", dialog => dialog.accept());
  await resume.click();
  await text("Đã xác nhận giao dịch mô phỏng.").waitFor();
});

test("Studio bẫy việc làm cho hoãn tự nguyện hoặc xác nhận sau phản hồi", async () => {
  await page.goto("/");
  await button("2. Bẫy việc làm nạp hoa hồng").click();
  await button("Tạm hoãn 15 phút").click();
  await button("Chuyển tiền đang tạm hoãn").waitFor();
  await button("Hủy lệnh mô phỏng").click();
  await text("Đã hủy giao dịch mô phỏng.").waitFor();
  await button("Bắt đầu lượt mô phỏng mới").click();
  await page.getByRole("button",{name:/Tôi quen biết công ty này/}).click();
  page.once("dialog", dialog => dialog.accept());
  await button("Tôi hiểu rủi ro và xác nhận tự chịu trách nhiệm").click();
  await text("Đã xác nhận giao dịch mô phỏng.").waitFor();
});

test("Studio giữ lệnh nạp thêm và cho xác nhận riêng ở ca giả danh", async () => {
  await page.goto("/");
  await button("2. Bẫy việc làm nạp hoa hồng").click();
  await page.getByRole("button", {name:/Họ thông báo phải nạp nốt/}).click();
  assert.equal(await button("Chuyển tiền đang tạm hoãn").isDisabled(), true);
  await button("1. Giả danh Công an dọa bắt").click();
  await page.getByRole("button", {name:/Không, tôi tự nguyện/}).click();
  const proceed = button("Tôi hiểu rủi ro và xác nhận tự chịu trách nhiệm");
  page.once("dialog", dialog => dialog.dismiss());
  await proceed.click();
  assert.equal(await text("Đã xác nhận giao dịch mô phỏng.").count(), 0);
  page.once("dialog", dialog => dialog.accept());
  await proceed.click();
  await text("Đã xác nhận giao dịch mô phỏng.").waitFor();
  await button("2. Bẫy việc làm nạp hoa hồng").click();
  await button("Chuyển tiền đang tạm hoãn").waitFor();
});

test("W201 hết hạn 11:23 dù lệnh 11:25 mở trước khi phê duyệt", async () => {
  const checkout = await context.newPage();
  await checkout.goto("/checkout?wallet=W201");
  const plainOrder = checkout.getByRole("button", {name:"Xác nhận chuyển tiền mô phỏng"});
  await plainOrder.waitFor();
  await page.goto("/risk-ops");
  await button("CASE-02 W201").click();
  await button("11:20").click();
  await approveFor(3);
  await text("Đã ghi lúc 11:20 · Phê duyệt cảnh báo W201").waitFor();
  await checkout.reload();
  await plainOrder.waitFor();
  assert.equal(await checkout.getByRole("button", {name:"Dừng để kiểm tra"}).count(), 0);
  await plainOrder.click();
  await checkout.getByText("Đã xác nhận lệnh trong mô phỏng.", {exact:true}).waitFor();
});

test("checkout đang mở nhận quyết định từ tab khác; người gửi vẫn có quyền xác nhận", async () => {
  const checkout = await context.newPage();
  await checkout.goto("/checkout?wallet=W201");
  await checkout.getByRole("button", {name:"Xác nhận chuyển tiền mô phỏng"}).waitFor();
  await page.goto("/risk-ops");
  await button("CASE-02 W201").click();
  await button("11:20").click();
  await approveFor(30);
  await checkout.getByRole("button", {name:"Dừng để kiểm tra"}).waitFor();
  await checkout.getByRole("button", {name:/Họ thông báo phải nạp nốt/}).click();
  await checkout.getByRole("button", {name:"Tiếp tục xác nhận mô phỏng"}).click();
  await checkout.reload();
  await checkout.getByText("Đã xác nhận lệnh trong mô phỏng.", {exact:true}).waitFor();
  assert.equal(await checkout.getByRole("button", {name:"Dừng để kiểm tra"}).count(), 0);
});

test("Studio vẫn hoàn thành ba ca khi dịch vụ đánh giá tạm ngừng", async () => {
  await page.route("**/api/evaluate", route => route.fulfill({status:503, body:"Unavailable"}));
  await page.goto("/");
  await button("Tạm hoãn 15 phút").click();
  assert.equal(await button("Chuyển tiền đang tạm hoãn").isDisabled(), true);
  await button("2. Bẫy việc làm nạp hoa hồng").click();
  await page.getByRole("button", {name:/Họ thông báo phải nạp nốt/}).click();
  assert.equal(await button("Chuyển tiền đang tạm hoãn").isDisabled(), true);
  await button("3. Giao dịch người quen bình thường").click();
  await button("Xác nhận chuyển tiền ngay").click();
  await text("Đã xác nhận giao dịch mô phỏng.").waitFor();
  await page.reload();
  await button("Chuyển tiền đang tạm hoãn").waitFor();
});

test("Studio ca 4 giữ mức nhắc nhẹ của bộ luật khi dịch vụ đánh giá tạm ngừng", async () => {
  await page.route("**/api/evaluate", route => route.fulfill({status:503, body:"Unavailable"}));
  let asked = 0;
  await page.route("**/api/socratic", route => { asked++; return route.continue(); });
  await page.goto("/");
  await button("4. Bạn quen qua mạng nhờ chuyển tiền vé").click();
  await text("DAVID NGUYEN").waitFor();
  await text("Lưu ý trước khi chuyển tiền").waitFor();
  assert.equal(await text("Câu hỏi phòng ngừa trước khi chuyển").count(), 0);
  assert.equal(await button("Tạm hoãn 15 phút").count(), 0);
  assert.equal(asked, 0);
  await button("Tôi đã kiểm tra & Tiếp tục").click();
  await text("Đã xác nhận giao dịch mô phỏng.").waitFor();
});

test("Studio áp dụng mức 3 từ dịch vụ và giữ lệnh khi mở Benchmark", async () => {
  await page.route("**/api/evaluate", async route => {
    const response = await route.fetch();
    const assessment = await response.json();
    await route.fulfill({json:{...assessment, level:3}});
  }, {times:1});
  await page.goto("/");
  const held = button("Chuyển tiền đang tạm hoãn");
  await held.waitFor();
  await button("Benchmark · Dữ liệu mock").click();
  await page.getByRole("heading", {name:"Benchmark · Số liệu mô phỏng (mock)"}).waitFor();
  await page.getByText(/giá trị đặt sẵn/).waitFor();
  await button("Đóng cửa sổ Benchmark").click();
  assert.equal(await held.isDisabled(), true);
  await button("Hủy lệnh mô phỏng").click();
  await page.reload();
  await text("Đã hủy giao dịch mô phỏng.").waitFor();
});

test("Risk Ops yêu cầu bổ sung khi ẩn đơn, đóng W101 khi đối soát được", async () => {
  await page.goto("/risk-ops");
  await button("CASE-01 W101").click();
  await button("11:09").click();
  const hide = page.getByLabel("Ẩn chứng từ");
  await hide.check();
  assert.equal(await button("Đóng cảnh báo thu hộ W101").count(), 0);
  await button("Yêu cầu bổ sung đơn hàng W101").click();
  await text("Đã ghi lúc 11:09 · Yêu cầu bổ sung đơn hàng W101").waitFor();
  await hide.uncheck();
  await button("Đóng cảnh báo thu hộ W101").click();
  await text("Đã ghi lúc 11:09 · Đóng cảnh báo thu hộ W101").waitFor();
  await openOrder();
  await checkOrder("W101", false);
});

test("Studio biên dịch chỉ thị tiếng Việt trong khi lệnh đang hoãn", async () => {
  await page.goto("/");
  await button("Tạm hoãn 15 phút").click();
  await page.getByPlaceholder("Nhập quy tắc chính sách mới bằng tiếng Việt...").fill("Kiểm tra nạp tiền làm nhiệm vụ");
  page.once("dialog", dialog => dialog.accept());
  await button("Áp dụng Policy").click();
  // The local heuristic names this rule_task_fraud; Bedrock may choose another rule_ name.
  await page.getByText(/COMPILED: rule_[a-z0-9_]+ = /).waitFor({timeout: 15000});
  assert.equal(await button("Chuyển tiền đang tạm hoãn").isDisabled(), true);
});

test("Copilot báo thời gian chờ khi hết lượt và cho gửi lại", async () => {
  await page.route("**/api/investigate", route => route.fulfill({
    status:429, headers:{"Retry-After":"7"}, json:{error:"Đã đạt giới hạn câu hỏi Copilot."},
  }), {times:1});
  await page.goto("/risk-ops");
  await button("Đã có ai trình báo?").click();
  await page.getByText(/Vui lòng thử lại sau 7 giây/).waitFor();
  await button("Gửi câu hỏi").click();
  await page.getByRole("heading", {name:"Đã có ai trình báo?"}).waitFor();
});
