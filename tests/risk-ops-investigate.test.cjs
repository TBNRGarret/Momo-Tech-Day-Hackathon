const { test } = require("node:test");
const assert = require("node:assert/strict");
const { getCaseSnapshot } = require("../src/lib/risk-ops/cases.ts");
const { investigate } = require("../src/lib/risk-ops/investigate.ts");
const snapshot = (id, time, hidden = []) => getCaseSnapshot(id, "2026-11-20T" + time + ":00+07:00", hidden);
const ask = (s, question, provider) => investigate(s, question, provider);

test("tuổi ví dựa trên giao dịch sớm nhất còn thấy trong lịch sử mẫu", async () => {
  for (const id of ["CASE-01", "CASE-02"]) {
    const current = snapshot(id, "11:09");
    const question = "Ví này đã hoạt động bao lâu?";
    const { findings } = await ask(current, question);
    assert.match(findings[0].text, /05\/10\/2023/);
    assert.match(findings[0].text, /ngày mở ví/);
    const oldest = current.transactions.find((t) => t.id === findings[0].evidenceIds[0]);
    assert.ok(oldest.fromWalletId === current.walletId || oldest.toWalletId === current.walletId);
    const before = getCaseSnapshot(id, "2023-10-04T23:59:59+07:00");
    assert.equal((await ask(before, question)).findings.length, 0);
    const masked = snapshot(id, "11:09", [oldest.id]);
    assert.doesNotMatch(JSON.stringify(await ask(masked, question)), /05\/10\/2023/);
    const baseline = current.transactions.filter((t) => t.occurredAt < "2026-09-01");
    assert.equal(baseline.length, 12);
    assert.deepEqual([...new Set(baseline.map((t) => t.occurredAt.slice(0, 4)))], ["2023", "2024", "2025", "2026"]);
    assert.ok(baseline.some((t) => t.fromWalletId === current.walletId));
    assert.ok(baseline.some((t) => t.toWalletId === current.walletId));
  }
});

test("thu hộ: kết quả và trích dẫn đổi theo giờ và chứng từ", async () => {
  const q = "Có căn cứ nào cho thấy đây là tiền góp chung?";
  const run = (time, hidden) => ask(snapshot("CASE-01", time, hidden), q);
  const full = await run("11:09");
  const early = await run("10:59");
  const hidden = await run("11:09", ["DH-2011"]);
  assert.match(JSON.stringify(full.findings), /14 người/);
  assert.match(JSON.stringify(full.findings), /khớp/i);
  assert.match(JSON.stringify(full.findings), /TX-20261120-1109-W101-D101/);
  assert.doesNotMatch(JSON.stringify(early), /TX-20261120-1109|khớp/i);
  assert.doesNotMatch(JSON.stringify(hidden), /DH-2011|khớp/i);
  assert.match(JSON.stringify(hidden), /cần.*chứng từ/i);
});

test("nguồn chung đích, trình báo và giới hạn suy luận", async () => {
  const s = snapshot("CASE-02", "11:19");
  const sources = await ask(s, "Những ví nào cũng gửi đến D201?");
  for (const id of ["W201", "W202", "W203"]) assert.match(JSON.stringify(sources.findings), new RegExp(id + "-D201"));
  assert.doesNotMatch(JSON.stringify(await ask(s, "Ai đã trình báo?")), /RP-2011/);
  const report = await ask(snapshot("CASE-02", "11:20"), "Ai đã trình báo?");
  assert.match(JSON.stringify(report.findings), /RP-2011-01/);
  assert.match(JSON.stringify(report.findings), /TX-20261120-.*W408-W201/);
  assert.match((await ask(s, "Đây có phải tiền cá cược?")).limitation, /chưa đủ/i);
});

test("mô hình chỉ chọn được nhận định từ snapshot; lỗi hoặc mã lạ dùng dự phòng", async () => {
  const s = snapshot("CASE-01", "10:59", ["DH-2011"]);
  const run = (select) => ask(s, "Tổng thu?", { name: "openai", select });
  const valid = await run(async (_question, facts) => {
    assert.doesNotMatch(JSON.stringify(facts), /DH-2011|TX-20261120-1109|RP-2011/);
    return JSON.stringify({ keys: ["receipts"] });
  });
  assert.equal(valid.mode, "openai");
  const invalid = await run(async () => '{"keys":["absent"]}');
  assert.equal(invalid.mode, "local");
  assert.equal(invalid.reason, "unavailable");
  const denied = await run(async () => { throw Error("AccessDenied"); });
  assert.equal(denied.mode, "local");
  assert.ok(denied.findings[0].evidenceIds.length);
});
