const { test } = require("node:test");
const assert = require("node:assert/strict");
const { getCaseSnapshot } = require("../src/lib/risk-ops/cases.ts");
const at = (time) => "2026-11-20T" + time + ":00+07:00";

test("historical snapshots include only evidence already available", () => {
  for (const id of ["CASE-01", "CASE-02"]) {
    const early = getCaseSnapshot(id, at("10:59"));
    assert.equal(early.senderCount, 48);
    assert.equal(early.receivedVnd, 12_000_000);
    assert.equal(early.sentVnd, 0);
    const paid = getCaseSnapshot(id, at("11:09"));
    assert.equal(paid.sentVnd, 11_800_000);
    assert.equal(paid.reports.length, 0);
    assert.equal(paid.transactions.length, early.transactions.length + 1);
  }
  assert.equal(getCaseSnapshot("CASE-02", at("11:19")).reports.length, 0);
  assert.equal(getCaseSnapshot("CASE-02", at("11:20")).reports.length, 1);
});

test("order links and aggregates respect evidence visibility", () => {
  const early = getCaseSnapshot("CASE-01", at("10:59"));
  assert.equal(early.paymentRequests.length, 1);
  assert.ok(early.transactions.every((t) => !t.paymentRequestId));
  const full = getCaseSnapshot("CASE-01", at("11:09"));
  const payment = full.transactions.find((t) => t.paymentRequestId === "DH-2011");
  assert.equal(payment.toWalletId, full.paymentRequests[0].issuerWalletId);
  assert.equal(payment.amountVnd, full.paymentRequests[0].amountVnd);
  const hidden = getCaseSnapshot("CASE-01", at("11:09"), ["DH-2011"]);
  assert.ok(!JSON.stringify(hidden).includes("DH-2011"));
  assert.equal(hidden.sentVnd, full.sentVnd);
  const noPayment = getCaseSnapshot("CASE-01", at("11:09"), [payment.id]);
  assert.equal(noPayment.sentVnd, 0);
  assert.ok(!noPayment.destinations.some((d) => d.walletId === payment.toWalletId));
  assert.ok(noPayment.destinations.some((d) => d.walletId === "W701"));
  assert.equal(getCaseSnapshot("CASE-01", at("11:09")).paymentRequests.length, 1);
});

test("destination drill-down includes original transfers and respects cutoff and hidden rows", () => {
  const full = getCaseSnapshot("CASE-02", at("11:09"));
  const dest = full.destinations.find((d) => d.walletId === "D201");
  assert.deepEqual(dest.sources.map((s) => s.walletId), ["W201", "W202", "W203"]);
  const leg = dest.sources.find((s) => s.walletId === "W203").transactions;
  assert.equal(leg.length, 1);
  assert.ok(full.transactions.some((t) => t.id === leg[0].id));
  const hidden = getCaseSnapshot("CASE-02", at("11:09"), [leg[0].id]);
  assert.ok(!hidden.destinations[0].sources.some((s) => s.walletId === "W203"));
  const previous = getCaseSnapshot("CASE-02", "2026-11-18T00:00:00+07:00");
  assert.deepEqual(previous.destinations[0].sources.map((s) => s.walletId), ["W201", "W202"]);
});
