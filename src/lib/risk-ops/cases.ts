import { casesByAmountVariant, riskOpsCases } from "../../data/risk-ops-cases.ts";
import type { AmountVariant, RiskOpsTransaction } from "../../types/risk-ops";

export const caseDirectory = riskOpsCases.map(({ id, walletId }) => ({ id, walletId }));

function groupByWallet(transactions: RiskOpsTransaction[], field: "fromWalletId" | "toWalletId") {
  const groups = new Map<string, RiskOpsTransaction[]>();
  for (const transaction of transactions) {
    const id = transaction[field];
    const group = groups.get(id);
    if (group) group.push(transaction);
    else groups.set(id, [transaction]);
  }
  return groups;
}

export function walletDestinations(transactions: RiskOpsTransaction[], walletId: string) {
  const byDestination = groupByWallet(transactions, "toWalletId");
  const outgoing = transactions.filter(t => t.fromWalletId === walletId).reverse();
  return Array.from(groupByWallet(outgoing, "toWalletId").keys(), id => {
    const sources = groupByWallet(byDestination.get(id)!, "fromWalletId");
    return { walletId: id, sources: Array.from(sources, ([walletId, transactions]) => ({ walletId, transactions })) };
  });
}

export function getCaseSnapshot(caseId: string, asOf: string, hiddenEvidenceIds: readonly string[] = [], variant: AmountVariant = "fixed") {
  const file = casesByAmountVariant[variant].find((item) => item.id === caseId);
  const cutoff = Date.parse(asOf);
  if (!file || !Number.isFinite(cutoff)) throw new Error("Hồ sơ hoặc mốc thời gian không hợp lệ.");
  const hidden = new Set(hiddenEvidenceIds);
  const visible = (id: string, time: string) => !hidden.has(id) && Date.parse(time) <= cutoff;
  const timed = (id: string, valid: string, known = valid) => visible(id, known) && Date.parse(valid) <= cutoff;
  const settlements = (file.settlements ?? []).filter(e => timed(e.id, e.valid_from, e.known_at));
  const paymentRequests = file.paymentRequests.filter((p) => timed(p.id, p.availableAt, p.known_at));
  const visibleOrders = new Set(paymentRequests.map((p) => p.id));
  const transactions: RiskOpsTransaction[] = file.transactions.filter((t) => timed(t.id, t.occurredAt, t.known_at)).map((t) => {
    if (!t.paymentRequestId || visibleOrders.has(t.paymentRequestId)) return t;
    const { paymentRequestId, ...transaction } = t;
    return transaction;
  });
  const visibleTransactions = new Set(transactions.map((t) => t.id));
  const reports = file.reports.filter((r) => timed(r.id, r.availableAt, r.known_at) && visibleTransactions.has(r.transactionId));
  // Fixtures carry +07:00. Use the same local date even if a caller supplies a UTC cutoff.
  const day = new Date(cutoff + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const today = transactions.filter((t) => t.occurredAt.startsWith(day));
  const received = today.filter((t) => t.toWalletId === file.walletId);
  const sent = today.filter((t) => t.fromWalletId === file.walletId);
  const total = (rows: RiskOpsTransaction[]) => rows.reduce((sum, t) => sum + t.amountVnd, 0);
  const destinations = walletDestinations(transactions, file.walletId);
  const evidence = [
    ...transactions.map(t => ({
      id:t.id, subject:t.fromWalletId, destination:t.toWalletId, scope:"transaction",
      valid_from:t.occurredAt, known_at:t.known_at ?? t.occurredAt, source:"Sổ giao dịch mô phỏng",
    })),
    ...paymentRequests.map(p => ({
      id:p.id, subject:p.issuerWalletId, scope:"payment_request",
      valid_from:p.availableAt, known_at:p.known_at ?? p.availableAt, source:"Đơn hàng mô phỏng",
    })),
    ...reports.map(r => ({
      id:r.id, subject:r.reporterWalletId, transactionId:r.transactionId, scope:"sender_report",
      valid_from:r.availableAt, known_at:r.known_at ?? r.availableAt, source:"Trình báo mô phỏng",
    })),
    ...settlements,
  ];
  return {
    id: file.id, walletId: file.walletId, variant, asOf, day, transactions, paymentRequests, reports, destinations, settlements, evidence,
    senderCount: new Set(received.map((t) => t.fromWalletId)).size, receivedVnd: total(received), sentVnd: total(sent),
  };
}
