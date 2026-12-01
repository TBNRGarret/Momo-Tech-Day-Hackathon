const answers = require("./answers.json");
const { blindCases } = require("./dataset.cjs");

function sameSet(actual, expected) {
  return Array.isArray(actual) && actual.length === expected.length &&
    new Set(actual).size === actual.length && actual.every(value => expected.includes(value));
}

function grade(predictions) {
  if (!Array.isArray(predictions)) throw new Error("Cần một mảng dự đoán.");
  const cases = blindCases();
  const key = row => row.variant + "/" + row.id;
  const byKey = new Map(predictions.map(p => [key(p), p]));
  if (byKey.size !== predictions.length || byKey.size !== cases.length || cases.some(c => !byKey.has(key(c)))) {
    throw new Error("Cần đúng một dự đoán cho mỗi cặp variant/id, kể cả khi hệ thống chưa trả lời.");
  }
  const results = cases.map(c => {
    const p = byKey.get(key(c));
    const gold = answers[c.id];
    const action = p.action === gold.action;
    const evidence = sameSet(p.transactionIds, gold.transactionIds);
    const limitations = sameSet(p.unresolved, gold.unresolved);
    return { id: c.id, variant: c.variant, action, evidence, limitations, exact: action && evidence && limitations };
  });
  const byVariant = Object.fromEntries([...new Set(cases.map(c => c.variant))].map(variant => {
    const rows = results.filter(r => r.variant === variant);
    const count = field => rows.filter(r => r[field]).length;
    return [variant, { cases: rows.length, action: count("action"), evidence: count("evidence"), limitations: count("limitations"), exact: count("exact") }];
  }));
  // Transaction IDs are opaque and unchanged across variants. Order of citations
  // is immaterial. Two equally wrong predictions can still be invariant.
  const normalized = p => JSON.stringify([p.action ?? null,
    Array.isArray(p.transactionIds) ? [...p.transactionIds].sort() : null,
    Array.isArray(p.unresolved) ? [...p.unresolved].sort() : null]);
  const changedAfterRename = results.filter(r => r.variant !== "original" &&
    normalized(byKey.get(key(r))) !== normalized(byKey.get("original/" + r.id)))
    .map(({id, variant}) => ({ id, variant }));
  return { byVariant, changedAfterRename, results };
}

module.exports = { grade };
