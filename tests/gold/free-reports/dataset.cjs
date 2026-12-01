const { ledgers, reports } = require("./inputs.json");

// The statement may name a wallet. Replace complete identifiers simultaneously,
// including in memos, so an alias can never change the direction of a transfer.
const aliases = {
  original: {},
  renamed: { W684: "W101", W937: "W201", W583: "W882", W758: "W654" },
  swapped: { W684: "W201", W937: "W101", W583: "W654", W758: "W882" },
};

function blindCases() {
  return Object.entries(aliases).flatMap(([variant, map]) => {
    const rename = value => value.replace(/\bW\d+\b/g, id => map[id] ?? id);
    return reports.map(({ id, ledger, reportedAt, reporterWalletId, selectedTransactionId, statement }) => ({
      id, variant, reportedAt, reporterWalletId: rename(reporterWalletId),
      selectedTransactionId, statement: rename(statement),
      transactions: ledgers[ledger]
        .filter(t => Date.parse(t.occurredAt) <= Date.parse(reportedAt))
        .map(t => ({ ...t, fromWalletId: rename(t.fromWalletId), toWalletId: rename(t.toWalletId), memo: rename(t.memo) })),
    }));
  });
}

module.exports = { blindCases };
