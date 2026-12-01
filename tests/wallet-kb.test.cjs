const { test } = require("node:test");
const assert = require("node:assert/strict");
const { getCaseSnapshot } = require("../src/lib/risk-ops/cases.ts");
const { investigate } = require("../src/lib/risk-ops/investigate.ts");
const view = (id, hidden = [], time = "11:09") => getCaseSnapshot(id, "2026-11-20T" + time + ":00+07:00", hidden);

test("W201 nhận ngày 06/11: 19 khoản; W203 và chiều chuyển có phạm vi riêng", async () => {
  const s = view("CASE-02");
  const answer = await investigate(s, "W201 nhận bao nhiêu ngày 06/11?");
  assert.match(answer.findings[0].text, /4\.750\.000đ/);
  const ids = s.transactions.filter(t => t.toWalletId === "W201" && t.occurredAt.startsWith("2026-11-06")).map(t => t.id);
  assert.equal(ids.length, 19);
  assert.deepEqual(answer.findings[0].evidenceIds, ids);
  assert.match((await investigate(view("CASE-02", [ids[0]]), "W201 nhận ngày 6/11/2026 bao nhiêu?")).findings[0].text, /4\.500\.000đ/);
  const none = await investigate(s, "W203 nhận bao nhiêu trong ngày 20/11?");
  assert.match(none.findings[0].text, /W203/);
  assert.deepEqual(none.findings[0].evidenceIds, []);
  const sent = await investigate(view("CASE-01"), "W101 đã chuyển bao nhiêu tiền?");
  assert.match(sent.findings[0].text, /11\.800\.000đ/);
  assert.equal(sent.findings[0].evidenceIds.length, 1);
  const scoped = await investigate(s, "W202 và W203 chuyển tổng cộng bao nhiêu tiền về D201 trong toàn bộ lịch sử?");
  assert.match(scoped.findings[0].text, /4\.650\.000đ/);
  assert.equal(scoped.findings[0].evidenceIds.length, 2);
});

test("chung đích cần nhiều ví gửi, chỉ dẫn các nhánh thật", async () => {
  const q = "Những ví nào cùng chuyển về một đích?";
  const a = await investigate(view("CASE-01"), q);
  assert.equal(a.findings.length, 0);
  assert.match(a.limitation, /chưa thấy/i);
  const b = await investigate(view("CASE-02"), q);
  assert.equal(b.findings.length, 1);
  assert.match(b.findings[0].text, /D201/);
  assert.ok(b.findings[0].evidenceIds.every(id => id.endsWith("-D201")));
});

test("hỏi hóa đơn khi ẩn đơn: còn khoản chi, thiếu chứng từ, tránh rò mã đơn", async () => {
  const q = "Có hóa đơn nào xác nhận khoản chi không?";
  const s = view("CASE-01", ["DH-2011"]);
  const a = await investigate(s, q);
  assert.match(a.limitation, /chứng từ/i);
  assert.match(JSON.stringify(a.findings), /TX-20261120-1109-W101-D101/);
  assert.doesNotMatch(JSON.stringify(a), /DH-2011|khớp/i);
  assert.match(JSON.stringify(await investigate(view("CASE-01"), q)), /DH-2011/);
});

test("quan hệ có nguồn cho lần góp cũ và các thành viên đợt hiện tại", async () => {
  const s = view("CASE-01");
  const f = (await investigate(s, "Có dấu hiệu góp chung không?")).findings.find(f => f.text.includes("14 người"));
  const proof = s.transactions.filter(t => f.evidenceIds.includes(t.id));
  const now = new Set(proof.filter(t => t.occurredAt.startsWith(s.day)).map(t => t.fromWalletId));
  const past = proof.filter(t => t.occurredAt < s.day);
  assert.equal(new Set(past.map(t => t.fromWalletId)).size, 14);
  assert.ok(past.every(t => now.has(t.fromWalletId) && now.has(t.toWalletId)));
});

test("sai phạm vi, thiếu chiều hoặc hỏi chủ tài khoản phải làm rõ", async () => {
  for (const q of ["W201 nhận bao nhiêu ngày 31/02?", "W201 nhận bao nhiêu ngày 22/11?", "W201 tổng bao nhiêu?", "Ai là chủ ví W201?", "W999 nhận bao nhiêu?", "W201 nhận bao nhiêu tháng trước?"]) {
    const a = await investigate(view("CASE-02"), q);
    assert.equal(a.findings.length, 0, q);
    assert.ok(a.limitation, q);
  }
});

test("adapter cloud chỉ chọn bằng chứng của phép tra, kể cả khi model chọn sai mã", async () => {
  let offered;
  const provider = { name: "bedrock", async select(_q, facts) {
    offered = facts;
    return JSON.stringify({ keys: ["unrelated-key"] });
  }};
  const result = await investigate(view("CASE-02"), "W201 nhận bao nhiêu ngày 06/11?", provider);
  assert.equal(offered.length, 1);
  assert.match(offered[0].text, /4\.750\.000đ/);
  assert.equal(result.mode, "local");
  assert.match(result.findings[0].text, /4\.750\.000đ/);
  const hidden = await investigate(view("CASE-01", ["DH-2011"]), "Có hóa đơn xác nhận khoản chi?", {
    name: "openai", async select(_q, facts) {
      assert.doesNotMatch(JSON.stringify(facts), /DH-2011/);
      return JSON.stringify({ keys: ["outflow"] });
    },
  });
  assert.equal(hidden.mode, "openai");
  assert.match(hidden.limitation, /chứng từ/);
  assert.match(JSON.stringify(hidden.findings), /TX-20261120-1109-W101-D101/);
});
