const { test } = require("node:test");
const assert = require("node:assert/strict");
const { riskOpsCases, riskOpsWallets, createPendingTransfer } = require("../src/data/risk-ops-cases.ts");

const today = "2026-11-20";
const at = (time) => today + "T" + time + ":00+07:00";
const morning = (c) => c.transactions.filter((t) => t.occurredAt.startsWith(today));
const receipts = (c) => morning(c).filter((t) => t.toWalletId === c.walletId);
const senders = (rows) => new Set(rows.map((t) => t.fromWalletId));
const [classCase, collectionCase] = riskOpsCases;

test("biến thể có cùng phân bố theo thời gian, giữ nguyên tổng và giao dịch W408", () => {
  const { getCaseSnapshot } = require("../src/lib/risk-ops/cases.ts");
  const snapshots = riskOpsCases.map(c => getCaseSnapshot(c.id, at("11:25"), [], "varied"));
  for (const [i, snapshot] of snapshots.entries()) {
    const incoming = receipts(snapshot);
    assert.ok(new Set(incoming.map(t => t.amountVnd)).size >= 3);
    assert.deepEqual([incoming.length, snapshot.senderCount, snapshot.receivedVnd], [48, 48, 12_000_000]);
    const base = riskOpsCases[i];
    assert.deepEqual(incoming.map(({amountVnd, ...tx}) => tx), receipts(base).map(({amountVnd, ...tx}) => tx));
    const other = c => c.transactions.filter(t => !receipts(c).includes(t));
    assert.deepEqual(other(snapshot), other(base));
    assert.ok(receipts(getCaseSnapshot(base.id, at("11:25"))).every(t => t.amountVnd === 250_000));
  }
  assert.deepEqual(receipts(snapshots[0]).map(t => t.amountVnd), receipts(snapshots[1]).map(t => t.amountVnd));
  const [report] = snapshots[1].reports;
  const tx = snapshots[1].transactions.find(t => t.id === report.transactionId);
  assert.deepEqual([tx.fromWalletId, tx.toWalletId, tx.amountVnd], ["W408", "W201", 250_000]);
});

test("hai hồ sơ có cùng 48 khoản thu, lời nhắn và thời điểm", () => {
  assert.deepEqual(riskOpsCases.map((c) => [c.id, c.walletId]), [["CASE-01", "W101"], ["CASE-02", "W201"]]);
  for (const c of riskOpsCases) {
    const incoming = receipts(c);
    assert.equal(morning(c).length, 49);
    assert.equal(senders(incoming).size, 48);
    assert.equal(incoming.length, 48);
    assert.ok(incoming.every((t) => t.amountVnd === 250_000));
    assert.deepEqual(["08", "09", "10"].map((h) => incoming.filter((t) => t.occurredAt.slice(11, 13) === h).length), [12, 21, 15]);
    assert.equal(incoming.at(-1).occurredAt, at("10:59"));
    const payment = morning(c).at(-1);
    assert.equal(payment.fromWalletId, c.walletId);
    assert.equal(payment.occurredAt, at("11:09"));
    assert.equal(payment.amountVnd, 11_800_000);
    assert.equal(incoming.reduce((sum, t) => sum + t.amountVnd, 0) - payment.amountVnd, 200_000);
  }
  const signature = (c) => morning(c).map(({ occurredAt, amountVnd, memo }) => [occurredAt, amountVnd, memo]);
  assert.deepEqual(signature(classCase), signature(collectionCase));
});

test("14 người góp tiền chung và chứng từ đối soát đúng chiều", () => {
  const past = classCase.transactions.filter((t) => t.occurredAt < today);
  const sport = senders(past.filter((t) => t.toWalletId === "W115"));
  const meal = senders(past.filter((t) => t.toWalletId === "W128"));
  const members = new Set([...sport, ...meal]);
  assert.deepEqual([sport.size, meal.size, members.size], [9, 8, 14]);
  assert.ok([...members].every((id) => senders(receipts(classCase)).has(id)));
  const [order] = classCase.paymentRequests;
  const [paid] = classCase.transactions.filter((t) => t.paymentRequestId === order.id);
  assert.equal(order.id, "DH-2011");
  assert.equal(order.quantity, 48);
  assert.equal(paid.toWalletId, "D101");
  assert.equal(order.issuerWalletId, paid.toWalletId);
  assert.equal(order.amountVnd, paid.amountVnd);
  assert.ok(order.availableAt < paid.occurredAt);
});

test("lịch sử W201 và hai ví trung gian cùng dẫn về D201", () => {
  const history = collectionCase.transactions.filter((t) => t.occurredAt < today);
  const repeatSenders = new Set();
  for (const [day, walletId, count] of [["06", "W201", 19], ["13", "W201", 23], ["17", "W202"], ["19", "W203"]]) {
    const rows = history.filter((t) => t.occurredAt.startsWith("2026-11-" + day));
    const incoming = rows.filter((t) => t.toWalletId === walletId);
    const outgoing = rows.find((t) => t.fromWalletId === walletId && t.toWalletId === "D201");
    assert.ok(incoming.length >= 2 && incoming.every((t) => t.occurredAt < outgoing.occurredAt));
    if (walletId === "W201") {
      assert.equal(senders(incoming).size, count);
      for (const id of senders(incoming)) repeatSenders.add(id);
    }
  }
  assert.equal([...senders(receipts(collectionCase))].filter((id) => repeatSenders.has(id)).length, 3);
  assert.equal(morning(collectionCase).at(-1).toWalletId, "D201");
});

test("trình báo 11:20 liên kết đúng người gửi và giao dịch gốc", () => {
  const [report] = collectionCase.reports;
  const original = collectionCase.transactions.find((t) => t.id === report.transactionId);
  assert.equal(report.availableAt, at("11:20"));
  assert.equal(original.fromWalletId, report.reporterWalletId);
  assert.equal(original.toWalletId, "W201");
  assert.ok(original.occurredAt < report.availableAt);
  assert.match(report.statement, /nhiệm vụ/);
  assert.equal(classCase.reports.length, 0);
});

test("lệnh chờ 11:25 nằm ngoài sổ giao dịch và chỉ thay đổi ví nhận", () => {
  const pending = createPendingTransfer();
  assert.equal(pending.status, "pending_confirmation");
  assert.equal(pending.createdAt, at("11:25"));
  assert.equal(pending.amountVnd, 5_000_000);
  assert.equal(pending.memo, "thanh toan");
  assert.equal(pending.toWalletId, "W201");
  assert.deepEqual(createPendingTransfer("W101"), { ...pending, toWalletId: "W101" });
  assert.ok(riskOpsCases.every((c) => c.transactions.every((t) => t.id !== pending.id)));
});

test("mã giao dịch duy nhất, ví tồn tại, sổ giao dịch đúng thứ tự giờ Việt Nam", () => {
  const ids = new Set();
  const wallets = new Set(riskOpsWallets.map((w) => w.id));
  assert.equal(wallets.size, riskOpsWallets.length);
  assert.ok(wallets.has(createPendingTransfer().fromWalletId));
  for (const c of riskOpsCases) {
    let previous = "";
    for (const t of c.transactions) {
      assert.ok(!ids.has(t.id));
      ids.add(t.id);
      assert.ok(wallets.has(t.fromWalletId) && wallets.has(t.toWalletId));
      assert.notEqual(t.fromWalletId, t.toWalletId);
      assert.ok(t.occurredAt >= previous && t.occurredAt.endsWith("+07:00"));
      assert.ok(Number.isFinite(Date.parse(t.occurredAt)));
      previous = t.occurredAt;
    }
  }
});
