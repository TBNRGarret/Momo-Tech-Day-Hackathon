const { test } = require("node:test");
const assert = require("node:assert/strict");
const { blindCases } = require("./gold/free-reports/dataset.cjs");
const { grade } = require("./gold/free-reports/score.cjs");
const { decisionBaseline } = require("./gold/free-reports/evaluate.cjs");
const { ledgers, reports } = require("./gold/free-reports/inputs.json");
const answers = require("./gold/free-reports/answers.json");

test("gold độc lập: ba nhóm cân bằng, mọi căn cứ tồn tại đúng lúc và đúng người gửi", () => {
  assert.deepEqual(Object.keys(answers).sort(), reports.map(r => r.id).sort());
  const groups = Object.values(answers).map(a => a.group);
  for (const group of ["duplicate", "topup", "unclear"]) assert.equal(groups.filter(g => g === group).length, 3);
  for (const c of blindCases()) {
    assert.deepEqual(Object.keys(c).sort(), ["id","variant","reportedAt","reporterWalletId","selectedTransactionId","statement","transactions"].sort());
    const a = answers[c.id];
    assert.ok(a.rationale && a.action && a.unresolved.length);
    assert.equal(new Set(c.transactions.map(t => t.id)).size, c.transactions.length);
    assert.ok(c.transactions.every(t => Date.parse(t.occurredAt) <= Date.parse(c.reportedAt)));
    for (const id of [...a.transactionIds, ...(c.selectedTransactionId ? [c.selectedTransactionId] : [])]) {
      assert.ok(c.transactions.some(t => t.id === id && t.fromWalletId === c.reporterWalletId), id);
    }
  }
  assert.ok(ledgers.L2.some(t => t.id === "T-939"));
  assert.ok(blindCases().every(c => !c.transactions.some(t => t.id === "T-939")));
});

test("đổi tất cả mã ví nhất quán trong sổ, người báo và lời kể; giữ nguyên nghiệp vụ", () => {
  const cases = blindCases();
  for (const variant of ["renamed", "swapped"]) {
    const map = new Map();
    for (const original of cases.filter(c => c.variant === "original")) {
      const renamed = cases.find(c => c.id === original.id && c.variant === variant);
      for (const t of original.transactions) {
        const row = renamed.transactions.find(r => r.id === t.id);
        for (const field of ["fromWalletId", "toWalletId"]) {
          assert.notEqual(row[field], t[field]);
          if (map.has(t[field])) assert.equal(row[field], map.get(t[field]));
          map.set(t[field], row[field]);
        }
        assert.deepEqual([row.amountVnd,row.occurredAt], [t.amountVnd,t.occurredAt]);
      }
      assert.equal(renamed.reporterWalletId, map.get(original.reporterWalletId));
      assert.equal(renamed.statement, original.statement.replace(/\bW\d+\b/g, id => map.get(id)));
    }
    assert.equal(new Set(map.values()).size, map.size);
  }
  const reporter = variant => cases.find(c => c.id === "R-17" && c.variant === variant).reporterWalletId;
  assert.deepEqual([reporter("renamed"), reporter("swapped")], ["W101","W201"]);
  assert.deepEqual(grade(cases.map(decisionBaseline)).changedAfterRename, []);
});

test("bộ chấm bắt sai hành động, thừa/thiếu nguồn, thiếu giới hạn và lệch theo mã ví", () => {
  const perfect = blindCases().map(({ id, variant }) => ({ id, variant, ...answers[id] }));
  assert.ok(grade(perfect).results.every(r => r.exact));
  assert.throws(() => grade([...perfect, perfect[0]]));
  assert.throws(() => grade(perfect.slice(1)));
  const wrong = perfect.map(p => structuredClone(p));
  const row = id => wrong.find(r => r.id === id && r.variant === "swapped");
  row("R-17").transactionIds.pop();
  row("R-29").transactionIds.push("T-407");
  row("R-52").action = "clarify_report";
  row("R-08").unresolved = [];
  row("R-34").transactionIds = null;
  const result = grade(wrong);
  assert.deepEqual(result.byVariant.swapped, {cases:9, action:8, evidence:6, limitations:8, exact:4});
  assert.equal(result.changedAfterRename.length, 5);
});
