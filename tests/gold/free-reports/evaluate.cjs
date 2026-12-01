const fs = require("node:fs");
const { blindCases } = require("./dataset.cjs");

// Adapter for the current product. Only an operator's warning option has a
// counterpart in this rubric. Expose missing outputs instead of guessing them.
function decisionBaseline(c) {
  const { decisionOptions } = require("../../../src/lib/risk-ops/decisions.ts");
  const { walletDestinations } = require("../../../src/lib/risk-ops/cases.ts");
  const tx = c.transactions.find(t => t.id === c.selectedTransactionId && t.fromWalletId === c.reporterWalletId);
  let warning;
  if (tx) {
    const options = decisionOptions({
      id: c.id, walletId: tx.toWalletId, asOf: c.reportedAt, day: c.reportedAt.slice(0, 10),
      transactions: c.transactions, paymentRequests: [], destinations: walletDestinations(c.transactions, tx.toWalletId),
      reports: [{ id: c.id, statement: c.statement, transactionId: tx.id, availableAt: c.reportedAt, reporterWalletId: c.reporterWalletId }],
    });
    warning = options.find(d => d.action === "warn");
  }
  return {
    id: c.id, variant: c.variant, action: warning ? "review_warning" : null,
    transactionIds: warning ? warning.evidenceIds.filter(id => c.transactions.some(t => t.id === id)) : null,
    unresolved: null,
  };
}

if (require.main === module) {
  const [mode = "--baseline", path] = process.argv.slice(2);
  const cases = blindCases();
  if (mode === "--inputs") console.log(JSON.stringify(cases, null, 2));
  else {
    let predictions;
    if (mode === "--baseline") predictions = cases.map(decisionBaseline);
    else if (mode === "--score" && path) predictions = JSON.parse(fs.readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
    else throw new Error("Dùng --inputs, --baseline hoặc --score <predictions.json>.");
    const { grade } = require("./score.cjs");
    console.log(JSON.stringify(grade(predictions), null, 2));
  }
}

module.exports = { decisionBaseline };
