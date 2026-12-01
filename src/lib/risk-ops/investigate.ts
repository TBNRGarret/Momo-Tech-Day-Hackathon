import type { InvestigationAnswer } from "../../types/risk-ops";
import { walletDestinations } from "./cases.ts";
import { clarify, dong, ids, queryWalletAmount, total, walletKB } from "./wallet-kb.ts";
import type { EvidenceFact as Fact, EvidenceResult, Snapshot } from "./wallet-kb";

// Only messages constructed by the application may be displayed in the UI.
export class ProviderStatusError extends Error {}

export interface InvestigationProvider {
  name: Exclude<InvestigationAnswer["mode"], "local">;
  requestedModel?: string;
  select(question: string, facts: { key: string; text: string }[]): Promise<string | { text: string; model?: string }>;
}

const normalize = (text: string) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

function availableFacts(s: Snapshot, walletId: string): Fact[] {
  const facts: Fact[] = [];
  const add = (key: string, text: string, evidenceIds: string[]) => facts.push({ key, text, evidenceIds });
  const { receipts: received, payments: sent, priorLinks, membershipProof, outgoing } = walletKB(s, walletId);
  const first = s.transactions.find((t) => t.fromWalletId === walletId || t.toWalletId === walletId);
  if (first) {
    const [year, month, day] = first.occurredAt.slice(0, 10).split("-");
    add("history", `Giao dịch sớm nhất quan sát được của ${walletId} trong mẫu là ngày ${day}/${month}/${year}. Hồ sơ chưa xác định được ngày mở ví.`, [first.id]);
  }
  add("receipts", `Trong ngày, ${walletId} đã nhận ${dong(total(received))} từ ${new Set(received.map(t => t.fromWalletId)).size} ví.`, ids(received));
  if (sent.length) add("outflow", `Trong ngày, ${walletId} đã chuyển đi ${dong(total(sent))}.`, ids(sent));
  if (priorLinks.length) {
    const count = new Set(priorLinks.map(t => t.fromWalletId)).size;
    add("relationships", `${count} người gửi trong đợt này từng chuyển tiền cho ví khác trong cùng nhóm. Đây là dấu vết liên hệ trước đợt thu.`, ids([...priorLinks, ...membershipProof]));
  }

  for (const order of s.paymentRequests) {
    const payment = outgoing.find((t) => t.paymentRequestId === order.id);
    if (walletId !== s.walletId && !payment && walletId !== order.issuerWalletId) continue;
    const matches = payment && payment.toWalletId === order.issuerWalletId && payment.amountVnd === order.amountVnd;
    const result = !payment ? "Chưa thấy giao dịch thanh toán liên kết trong ngày."
      : matches ? "Khoản thanh toán khớp số tiền và ví phát hành đơn." : "Cần đối chiếu lại số tiền hoặc ví nhận.";
    add("order:" + order.id, `${order.description}, ${order.quantity} áo, trị giá ${dong(order.amountVnd)}, do ${order.issuerWalletId} phát hành. ${result}`,
      payment ? [order.id, payment.id] : [order.id]);
  }
  const destinations = walletId === s.walletId ? s.destinations : walletDestinations(s.transactions, walletId);
  for (const e of s.settlements ?? []) {
    if (e.subject === walletId || e.destination === walletId) add("settlement:" + e.id,
      `Hồ sơ hộ kinh doanh xác nhận cạnh ${e.subject} → ${e.destination} dùng để đối soát, hiệu lực từ ${e.valid_from.slice(0,10)}, được tiếp nhận lúc ${e.known_at.slice(11,16)}.`, [e.id]);
  }
  for (const destination of destinations) {
    const sources = destination.sources;
    if (sources.length < 2) continue;
    add("destination:" + destination.walletId, `Trong lịch sử đã thấy, ${sources.map((source) => source.walletId).join(", ")} chuyển về ${destination.walletId}.`,
      sources.flatMap((source) => source.transactions.map((t) => t.id)));
  }
  for (const r of s.reports) {
    const reported = s.transactions.find(t => t.id === r.transactionId);
    if (reported?.fromWalletId === walletId || reported?.toWalletId === walletId)
      add("report:" + r.id, `Lúc ${r.availableAt.slice(11, 16)}, ${r.reporterWalletId} trình báo: “${r.statement}”`, [r.id, r.transactionId]);
  }
  for (const t of s.transactions) {
    add(t.id, `${t.occurredAt.slice(0, 10)} lúc ${t.occurredAt.slice(11, 16)}, ${t.fromWalletId} chuyển ${dong(t.amountVnd)} tới ${t.toWalletId}. Nội dung: ${t.memo || "(để trống)"}.`, [t.id]);
  }
  return facts;
}

function retrieve(s: Snapshot, q: string, facts: Fact[]): EvidenceResult | undefined {
  const pick = (...groups: string[]) => facts.filter(f => groups.includes(f.key.split(":")[0]));
  const exact = facts.find(f => f.key.startsWith("TX-") && q.includes(f.key.toLowerCase()));
  if (exact) return { facts: [exact], limitation: "" };
  if (/ho kinh doanh|tai khoan doi soat|diem thu|doi soat.*d\d+/.test(q)) return {facts:pick("settlement"),
    limitation:pick("settlement").length ? "Chứng từ chỉ giải thích cạnh chuyển ra. Khoản tiền của người trình báo cần được kiểm tra riêng." : "Chưa có xác minh tài khoản đối soát tại thời điểm này."};
  if (/chu (vi|tai khoan)|dung ten/.test(q)) return clarify("Chưa có bằng chứng định danh chủ ví trong hồ sơ.");
  if (/trinh bao|khieu nai|to cao|nan nhan|phan anh/.test(q)) {
    const reports = pick("report");
    return { facts: reports, limitation: reports.length ? "" : "Chưa có trình báo hiển thị cho ví tại mốc này." };
  }
  if (/ca cuoc|danh bac|pham toi|rua tien/.test(q)) return { facts: pick("destination", "report"), limitation: "Chưa đủ bằng chứng để kết luận mục đích sử dụng tiền hoặc ý định của chủ ví." };
  if (/thu ho|thu hop le|gop|\bdon\b|chung tu|ao lop|doi soat|xuong|quen|quan he|xac minh.*khoan chi|khoan chi.*xac minh/.test(q)) {
    const orders = pick("order");
    const evidence = orders.length ? [...orders, ...pick("relationships")] : pick("outflow", "relationships");
    return { facts: evidence, limitation: orders.length ? "" : "Cần chứng từ liên kết với khoản chi để xác minh mục đích thu hộ. Hiện chưa thấy chứng từ phù hợp trong hồ sơ." };
  }
  if (/bao nhieu|\btong\b|chenh lech|con lai|so tien|tien nhan|tien chuyen/.test(q)) return queryWalletAmount(s, q);
  if (/chung dich|cung.*dich|dich den|chuyen ve|gui den|do ve|trung gian/.test(q)) {
    const target = q.match(/(?:den|ve|toi|dich)\s+(?:vi\s+)?([wd]\d+)\b/)?.[1].toUpperCase();
    let shared = pick("destination");
    if (target) {
      const rows = s.transactions.filter(t => t.toWalletId === target);
      const senders = Array.from(new Set(rows.map(t => t.fromWalletId)));
      shared = senders.length < 2 ? [] : [{ key: "destination:" + target,
        text: `Trong hồ sơ, ${senders.join(", ")} cùng chuyển tới ${target}.`, evidenceIds: ids(rows) }];
    }
    return { facts: shared, limitation: shared.length ? "" : "Chưa thấy đích chung có ít nhất hai ví gửi trong phạm vi đang xem." };
  }
  if (/tuoi (vi|tai khoan)|mo (vi|tai khoan)|tao (vi|tai khoan)|hoat dong bao lau|tu bao gio|tu khi nao|som nhat|lau nam|lich su (ck|chuyen khoan|giao dich)/.test(q)) return { facts: pick("history"), limitation: "" };
  if (/tom tat|tinh hinh|bang chung|rui ro|nghi van/.test(q)) return { facts: pick("receipts", "order", "destination", "report"), limitation: "" };
  return undefined;
}

export async function investigate(s: Snapshot, question: string, provider?: InvestigationProvider): Promise<InvestigationAnswer> {
  const q = normalize(question);
  const wallet = q.match(/\b[wd]\d+\b/)?.[0].toUpperCase() ?? s.walletId;
  const available = availableFacts(s, wallet);
  const result = retrieve(s, q, available);
  const facts = result?.facts ?? available;
  let mode: InvestigationAnswer["mode"] = "local";
  let reason: InvestigationAnswer["reason"] = "local";
  let model: string | undefined;
  let fallbackDetail: string | undefined;
  let keys = result ? facts.map(f => f.key) : [];
  if (provider && facts.length) {
    try {
      // Only the server resolves selections to claims and citations. The model cannot invent either.
      const response = await provider.select(question, facts.map(({ key, text }) => ({ key, text })));
      const selected: unknown = JSON.parse(typeof response === "string" ? response : response.text).keys;
      if (!Array.isArray(selected) || selected.length > 5 || !selected.every((key) => facts.some((f) => f.key === key))) {
        throw new ProviderStatusError("Model trả về lựa chọn bằng chứng ngoài phạm vi cho phép.");
      }
      // Preserve all required evidence for a recognized query; the model may rank it.
      keys = Array.from(new Set<string>([...selected, ...keys]));
      mode = provider.name;
      if (typeof response !== "string") model = response.model;
      reason = undefined;
    } catch (error) {
      reason = "unavailable";
      if (error instanceof ProviderStatusError) fallbackDetail = error.message;
    }
  }
  const findings = keys.map((key) => {
    const { text, evidenceIds } = facts.find((f) => f.key === key)!;
    return { text, evidenceIds };
  });
  const limitation = result?.limitation || (findings.length ? "" : "Chưa đủ dữ kiện để trả lời. Hãy nêu mã ví, ngày và chiều tiền hoặc chứng từ cần kiểm tra.");
  return { mode, reason, model, requestedModel: provider?.requestedModel, fallbackDetail, findings, limitation };
}
