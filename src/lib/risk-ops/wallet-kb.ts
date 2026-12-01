import type { getCaseSnapshot } from "./cases";
import type { RiskOpsTransaction } from "../../types/risk-ops";

export type Snapshot = ReturnType<typeof getCaseSnapshot>;
export type EvidenceFact = { key: string; text: string; evidenceIds: string[] };
export type EvidenceResult = { facts: EvidenceFact[]; limitation: string };

export const dong = (value: number) => value.toLocaleString("vi-VN") + "đ";
export const ids = (rows: RiskOpsTransaction[]) => rows.map(t => t.id);
export const total = (rows: RiskOpsTransaction[]) => rows.reduce((sum, t) => sum + t.amountVnd, 0);
const walletIds = (text: string) => Array.from(new Set(text.toUpperCase().match(/\b[WD]\d+\b/g) ?? []));
export const clarify = (limitation: string): EvidenceResult => ({ facts: [], limitation });

// The only input to a wallet view is the already filtered case snapshot.
export function walletKB(s: Snapshot, walletId: string) {
  const incoming = s.transactions.filter(t => t.toWalletId === walletId);
  const outgoing = s.transactions.filter(t => t.fromWalletId === walletId);
  const receipts = incoming.filter(t => t.occurredAt.startsWith(s.day));
  const payments = outgoing.filter(t => t.occurredAt.startsWith(s.day));
  const members = new Set(receipts.map(t => t.fromWalletId));
  const priorLinks = s.transactions.filter(t =>
    t.occurredAt < s.day && members.has(t.fromWalletId) && members.has(t.toWalletId));
  const linkedMembers = new Set(priorLinks.flatMap(t => [t.fromWalletId, t.toWalletId]));
  const membershipProof = receipts.filter(t => linkedMembers.has(t.fromWalletId));
  return { walletId, incoming, outgoing, receipts, payments, priorLinks, membershipProof };
}

// An omitted year refers to the demo year. Unsupported periods require clarification.
function queryPeriod(q: string, day: string, linkedWallets: boolean): { day: string | null } | { error: string } {
  const datePattern = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{4})?)\b/g;
  const dates = q.match(datePattern) ?? [];
  const remaining = q.replace(datePattern, "");
  if (dates.length > 1 || /\b(tuan|thang|nam truoc|nam nay|quy|luc|hom kia|hom sau|ngay mai)\b|\d+:\d+|\d+\s*(gio|ngay)|ngay\s+\d|\b(tu ngay|den ngay|truoc ngay|sau ngay)\b/.test(remaining)) {
    return { error: "Hãy chỉ rõ một ngày (dd/mm/yyyy) hoặc chọn toàn bộ lịch sử đang hiển thị." };
  }
  const firstDate = dates[0];
  if (!firstDate) {
    if (/hom qua/.test(q)) return { day: new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10) };
    if (/lich su|tu truoc den nay|tat ca cac ngay/.test(q) || (linkedWallets && !/hom nay|trong ngay/.test(q))) return { day: null };
    return { day };
  }
  const parts = firstDate.split(/[/-]/);
  const [year, month, date] = parts[0].length === 4 ? parts : [parts[2] || day.slice(0, 4), parts[1], parts[0]];
  const iso = [year, month.padStart(2, "0"), date.padStart(2, "0")].join("-");
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== iso || iso > day) {
    return { error: "Ngày tra cứu cần hợp lệ và nằm trong phạm vi mốc điều tra." };
  }
  return { day: iso };
}

export function queryWalletAmount(s: Snapshot, q: string): EvidenceResult {
  const receive = /\b(nhan|thu|vao)\b/.test(q);
  const spend = /\b(chuyen|gui|chi|rut|ra)\b/.test(receive ? q.replace(/chuyen khoan|chuyen vao/g, "") : q);
  const net = /chenh lech|con lai/.test(q);
  const named = walletIds(q);
  const unknown = named.find(id => id !== s.walletId && !s.transactions.some(t => t.fromWalletId === id || t.toWalletId === id));
  if (unknown) return clarify(`Chưa thấy ví ${unknown} trong hồ sơ ở mốc này.`);
  if (!net && receive === spend) return clarify("Bạn muốn tính tổng tiền nhận hay tổng tiền chuyển đi?");
  const peerMatch = q.match(receive ? /\btu\s+(?:vi\s+)?([wd]\d+)\b/ : /\b(?:ve|den|toi|sang|cho)\s+(?:vi\s+)?([wd]\d+)\b/);
  const peer = peerMatch?.[1].toUpperCase();
  const period = queryPeriod(q, s.day, Boolean(peer));
  if ("error" in period) return clarify(period.error);
  const subjects = named.filter(id => id !== peer);
  if (!subjects.length) subjects.push(s.walletId);
  if ((subjects.length > 1 && !/\bva\b|,/.test(q)) || (net && (subjects.length !== 1 || peer))) {
    return clarify("Hãy chỉ rõ ví gửi, ví nhận và chiều tiền cần tính.");
  }
  const scope = subjects.map(id => walletKB(s, id));
  const dayRows = (rows: RiskOpsTransaction[]) => rows.filter(t => !period.day || t.occurredAt.startsWith(period.day));
  const when = period.day ? "ngày " + period.day.split("-").reverse().join("/") : "trong toàn bộ lịch sử hiển thị";
  const subject = subjects.join(" và ");
  if (net) {
    const credit = dayRows(scope[0].incoming);
    const debit = dayRows(scope[0].outgoing);
    return { facts: [{ key: "net", text: `Chênh lệch thu và chi của ${subject} ${when} là ${dong(total(credit) - total(debit))}.`,
      evidenceIds: ids([...credit, ...debit]) }], limitation: "" };
  }
  const rows = dayRows(scope.flatMap(w => receive ? w.incoming : w.outgoing))
    .filter(t => !peer || (receive ? t.fromWalletId : t.toWalletId) === peer);
  const direction = receive ? "nhận" : "chuyển đi";
  const counterparty = peer ? (receive ? " từ " : " tới ") + peer : "";
  const others = new Set(rows.map(t => receive ? t.fromWalletId : t.toWalletId));
  const text = rows.length
    ? `${subject} ${direction} ${dong(total(rows))}${counterparty} ${when}, qua ${rows.length} giao dịch với ${others.size} ví đối ứng.`
    : `Chưa thấy giao dịch ${direction}${counterparty} của ${subject} ${when} trong mẫu ở mốc này.`;
  return { facts: [{ key: receive ? "receipts" : "outflow", text, evidenceIds: ids(rows) }], limitation: "" };
}
