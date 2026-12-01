const { test } = require("node:test");
const assert = require("node:assert/strict");
const { getCaseSnapshot } = require("../src/lib/risk-ops/cases.ts");
const { createPendingTransfer } = require("../src/data/risk-ops-cases.ts");
const { decisionOptions, recordDecision, warningFor, revokeWarning, warningScope } = require("../src/lib/risk-ops/decisions.ts");

const time = t => "2026-11-20T" + t + ":00+07:00";
const ops = (id, t, hidden = []) => decisionOptions(getCaseSnapshot(id, time(t), hidden));
const order = createPendingTransfer();

test("11:19, trình báo đơn thuần và mở rộng D201 đều chưa bật cảnh báo", () => {
  const earlier = ops("CASE-02", "11:19");
  assert.deepEqual(earlier.map(d => [d.action, d.walletId]), [["investigate", "D201"]]);
  assert.equal(warningFor(order, earlier), undefined);
  assert.equal(warningFor(order, []), undefined);
  const after = ops("CASE-02", "11:20");
  const approval = after.find(d => d.action === "warn");
  assert.equal(approval.walletId, "W201");
  for (const id of [approval.evidenceIds[0], approval.evidenceIds[1], approval.evidenceIds[2]]) {
    assert.ok(!ops("CASE-02", "11:20", [id]).some(d => d.action === "warn"));
  }
});

test("phê duyệt có hiệu lực theo giờ, đúng ví nhận và không tạo bản ghi trùng", () => {
  const approve = at => ({...ops("CASE-02", "11:20").find(d => d.action === "warn"), effectiveAt:time(at), justification:"Dòng tiền độc lập và trình báo liên quan", expiresAt:time("11:35")});
  const saved = recordDecision([], approve("11:20"));
  assert.deepEqual(recordDecision(saved, approve("11:25")), saved);
  assert.equal(warningFor(order, saved), saved[0]);
  assert.equal(warningFor(createPendingTransfer("W101"), saved), undefined);
  assert.equal(warningFor({ ...order, createdAt: time("11:19") }, saved), undefined);
  assert.equal(warningFor(order, [approve("11:26")]), undefined);
  assert.equal(warningFor(order, [approve("11:25")]).effectiveAt, time("11:25"));
});

test("phạm vi, thời hạn, chứng từ đến muộn và thu hồi có lịch sử", () => {
  const snapshot = getCaseSnapshot("CASE-02", time("11:20"));
  const opt = decisionOptions(snapshot).find(d => d.action === "warn");
  assert.ok(opt);
  assert.throws(()=>recordDecision([], opt));
  assert.equal(snapshot.settlements.length, 0);
  for (const category of ["duplicate", "unclear"]) {
    const reports = snapshot.reports.map(r => ({...r, review:{statement:r.statement, category}}));
    assert.equal(decisionOptions({...snapshot, reports}).some(d=>d.action==="warn"),false);
  }
  const late=getCaseSnapshot("CASE-02",time("11:23"));
  assert.equal(late.settlements.length,3);
  assert.equal(late.reports.length,1);
  assert.equal(warningScope(late).structureIds.length,0);
  assert.equal(decisionOptions(late).some(d=>d.action==="warn"),false);
  const d={...opt,justification:"Căn cứ riêng",expiresAt:time("11:25")};
  assert.equal(warningFor(order,recordDecision([],d)),undefined);
  const saved=recordDecision([],{...d,expiresAt:time("11:35")});
  const revoked=revokeWarning(saved,d,time("11:24"));
  assert.equal(warningFor(order,revoked),undefined);
  assert.ok(warningFor({...order,createdAt:time("11:23")},revoked));
  assert.equal(revoked[0].effectiveAt,time("11:20"));
});

test("W101 đóng sau đối soát; ẩn đơn chỉ cho yêu cầu bổ sung, cả hai đều không bật cảnh báo", () => {
  assert.ok(!ops("CASE-01", "10:59").some(d => d.action === "close"));
  const close = ops("CASE-01", "11:09");
  const request = ops("CASE-01", "11:09", ["DH-2011"]);
  assert.deepEqual(close.map(d => d.action), ["close"]);
  assert.deepEqual(request.map(d => d.action), ["request"]);
  assert.ok(close[0].evidenceIds.includes("DH-2011"));
  assert.ok(!request[0].evidenceIds.includes("DH-2011"));
  assert.equal(warningFor(createPendingTransfer("W101"), [...close, ...request]), undefined);
});
