import type { getCaseSnapshot } from "./cases";
import type { PendingTransfer } from "../../types/risk-ops";

type Snapshot = ReturnType<typeof getCaseSnapshot>;
export type Action = "close" | "request" | "investigate" | "warn";
export interface Decision {
  caseId: string;
  action: Action;
  walletId: string;
  effectiveAt: string;
  reason: string;
  evidenceIds: string[];
  justification?: string;
  expiresAt?: string;
  revokedAt?: string;
}

export function warningScope(s: Snapshot) {
  const matched = s.reports.flatMap(report => {
    const tx = s.transactions.find(t => t.id === report.transactionId && t.fromWalletId === report.reporterWalletId && t.toWalletId === s.walletId);
    return tx ? [{ report, tx }] : [];
  });
  const candidate = matched.find(({report}) => report.review?.statement === report.statement && report.review.category === "withdrawal_topup");
  // Other payers and other sending wallets supply evidence independent of the complaint.
  const incoming = s.transactions.filter(t => t.toWalletId === s.walletId && t.occurredAt.startsWith(s.day)
    && !matched.some(m => m.tx.fromWalletId === t.fromWalletId));
  for (const payment of s.transactions.filter(t => t.fromWalletId === s.walletId && t.occurredAt.startsWith(s.day))) {
    const shared = s.destinations.find(d => d.walletId === payment.toWalletId && d.sources.length > 1);
    const receipts = incoming.filter(t => t.occurredAt <= payment.occurredAt && t.amountVnd < payment.amountVnd);
    const peers = new Map(receipts.map(t => [t.fromWalletId, t]));
    const verified = s.settlements?.some(e => e.subject === s.walletId && e.destination === payment.toWalletId
      && Date.parse(e.valid_from) <= Date.parse(payment.occurredAt));
    if (shared && peers.size >= 2 && !verified) {
      const other = shared.sources.find(source => source.walletId !== s.walletId)!;
      const structureIds = [payment.id, other.transactions[0].id, ...Array.from(peers.values()).slice(0, 2).map(t => t.id)];
      return { matched, candidate, structureIds };
    }
  }
  return { matched, candidate, structureIds: [] as string[] };
}

export function decisionOptions(s: Snapshot): Decision[] {
  const options: Decision[] = [];
  function add(action: Action, walletId: string, reason: string, evidenceIds: string[]) {
    options.push({ caseId: s.id, action, walletId, effectiveAt: s.asOf, reason, evidenceIds });
  }
  if (s.walletId === "W101") {
    const payment = s.transactions.find(t => t.fromWalletId === s.walletId && t.toWalletId === "D101" && t.occurredAt.startsWith(s.day));
    if (payment) {
      const order = s.paymentRequests.find(p => p.id === payment.paymentRequestId && p.issuerWalletId === payment.toWalletId && p.amountVnd === payment.amountVnd);
      if (order) add("close", s.walletId, "Khoản trả xưởng khớp số tiền, ví nhận và đơn áo lớp.", [order.id, payment.id]);
      else add("request", s.walletId, "Cần đơn hàng để xác minh mục đích khoản chi.", [payment.id]);
    }
  }
  for (const destination of s.destinations) {
    if (destination.sources.length > 1 && !s.settlements?.some(e => e.subject === s.walletId && e.destination === destination.walletId
      && destination.sources.find(source => source.walletId === s.walletId)?.transactions.every(t => Date.parse(t.occurredAt) >= Date.parse(e.valid_from)))) {
      add("investigate", destination.walletId, "Nhiều ví chuyển tiền tới cùng một đích.", destination.sources.map(source => source.transactions[0].id));
    }
  }
  const {candidate, structureIds} = warningScope(s);
  if (candidate && structureIds.length) {
    add("warn", s.walletId, "Lời kể đã đối chiếu và dòng tiền độc lập cùng ủng hộ việc hỏi người gửi tiếp theo.", [candidate.report.id, candidate.tx.id, ...structureIds]);
  }
  return options;
}

export function decisionKey(d: Decision) {
  return [d.caseId, d.action, d.walletId, ...d.evidenceIds].join("/");
}

export function recordDecision(previous: Decision[], decision: Decision) {
  if (decision.action === "warn" && (!decision.justification?.trim() || !(Date.parse(decision.expiresAt ?? "") > Date.parse(decision.effectiveAt)))) {
    throw new Error("Cần căn cứ riêng và thời hạn sau mốc duyệt.");
  }
  return previous.some(d => decisionKey(d) === decisionKey(decision)) ? previous : [...previous, decision];
}

export function revokeWarning(previous: Decision[], target: Decision, at: string) {
  return previous.map(d => d.action === "warn" && decisionKey(d) === decisionKey(target) && !d.revokedAt
    && Date.parse(at) >= Date.parse(d.effectiveAt) ? { ...d, revokedAt: at } : d);
}

export function warningFor(transfer: PendingTransfer, decisions: Decision[]) {
  return decisions.find(d => d.action === "warn" && d.walletId === transfer.toWalletId &&
    Boolean(d.justification?.trim()) && Date.parse(d.effectiveAt) <= Date.parse(transfer.createdAt)
    && Date.parse(transfer.createdAt) < Date.parse(d.expiresAt ?? "")
    && (!d.revokedAt || Date.parse(transfer.createdAt) < Date.parse(d.revokedAt)));
}
