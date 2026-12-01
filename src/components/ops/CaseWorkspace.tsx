"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Clock3, FileText, GitBranch, Inbox, Landmark, Users, Wallet } from "lucide-react";
import { caseDirectory, getCaseSnapshot } from "@/lib/risk-ops/cases";
import type { CaseWalletId, RiskOpsTransaction } from "@/types/risk-ops";
import { InvestigationCopilot, OriginalEvidence } from "./InvestigationCopilot";
import { CaseDecisions } from "./CaseDecisions";

const times = ["08:59", "09:59", "10:59", "11:09", "11:19", "11:20", "11:23", "11:24", "11:25"];
const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const card = "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5";
const sectionTitle = "mb-3 flex items-center gap-2 text-base font-bold";
const emptyText = "text-sm text-slate-500";
type Snapshot = ReturnType<typeof getCaseSnapshot>;

function localTime(iso: string) {
  return iso.slice(8, 10) + "/" + iso.slice(5, 7) + "/" + iso.slice(0, 4) + " · " + iso.slice(11, 16);
}

function TransactionRow({ tx }: { tx: RiskOpsTransaction }) {
  return (
    <details className="border-b border-slate-100 text-sm last:border-0">
      <summary className="cursor-pointer py-2">
        <span className="ml-1 inline-flex max-w-full flex-wrap items-baseline gap-x-3 gap-y-1 align-middle">
          <span className="text-xs tabular-nums text-slate-500">{localTime(tx.occurredAt)}</span>
          <span className="font-mono">{tx.fromWalletId} → {tx.toWalletId}</span>
          <strong className="tabular-nums">{money.format(tx.amountVnd)}</strong>
        </span>
      </summary>
      <dl className="mb-2 grid gap-1 rounded-lg bg-slate-50 p-3 text-xs">
        <dt className="text-slate-500">Mã giao dịch</dt><dd className="break-all font-mono">{tx.id}</dd>
        <dt className="mt-1 text-slate-500">Nội dung chuyển tiền</dt><dd>{tx.memo || "(để trống)"}</dd>
        {tx.paymentRequestId && <><dt className="mt-1 text-slate-500">Mã đơn liên kết</dt><dd>{tx.paymentRequestId}</dd></>}
      </dl>
    </details>
  );
}

function Ledger({ snapshot }: { snapshot: Snapshot }) {
  const [period, setPeriod] = useState("today");
  const [wallet, setWallet] = useState("");
  const needle = wallet.trim().toUpperCase();
  const rows = snapshot.transactions.filter((t) => {
    const isToday = t.occurredAt.startsWith(snapshot.day);
    return (period === "all" || (period === "today") === isToday)
      && (!needle || t.fromWalletId.includes(needle) || t.toWalletId.includes(needle));
  }).reverse();
  return (
    <section id="so-giao-dich" className={card}>
      <h2 className={sectionTitle}>Sổ giao dịch</h2>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <select aria-label="Phạm vi sổ giao dịch" value={period} onChange={(e) => setPeriod(e.target.value)} className="rounded-lg border p-2">
          <option value="today">Trong ngày</option><option value="history">Lịch sử trước hôm nay</option><option value="all">Toàn bộ lịch sử</option>
        </select>
        <input aria-label="Lọc theo mã ví" placeholder="Lọc theo mã ví" value={wallet} onChange={(e) => setWallet(e.target.value)} className="min-w-0 rounded-lg border p-2" />
        <span className="text-slate-500">{rows.length} giao dịch</span>
      </div>
      <div className="max-h-96 overflow-auto">
        {rows.map((tx) => <TransactionRow key={tx.id} tx={tx} />)}
        {!rows.length && <p className={emptyText}>Chưa có giao dịch phù hợp.</p>}
      </div>
    </section>
  );
}

function Destinations({ snapshot }: { snapshot: Snapshot }) {
  const shared = snapshot.destinations.filter(d => d.sources.length > 1);
  return (
    <section id="vi-chung-dich" className={card}>
      <h2 className={sectionTitle}><GitBranch size={18} aria-hidden /> Ví cùng chuyển đến một đích</h2>
      {snapshot.settlements.map(e => <OriginalEvidence key={e.id} snapshot={snapshot} id={e.id} />)}
      {!shared.length && <p className={emptyText}>Chưa thấy đích nào của {snapshot.walletId} có thêm ví khác cùng chuyển đến.</p>}
      {shared.map((destination) => (
        <details key={destination.walletId} className="rounded-xl border border-slate-200 px-3">
          <summary className="cursor-pointer py-3 font-semibold">Đích {destination.walletId} · {destination.sources.length} ví gửi</summary>
          {destination.sources.map((source) => (
            <details key={source.walletId} className="mb-2 rounded-lg bg-slate-50 px-3">
              <summary className="cursor-pointer py-2 text-sm font-semibold">{source.walletId} → {destination.walletId} · {source.transactions.length} giao dịch</summary>
              {source.transactions.map((tx) => <TransactionRow key={tx.id} tx={tx} />)}
            </details>
          ))}
        </details>
      ))}
    </section>
  );
}

function OrderEvidence({ snapshot }: { snapshot: Snapshot }) {
  return (
    <>
      {!snapshot.paymentRequests.length && <p className={emptyText}>Chưa có chứng từ để đối soát ở mốc này.</p>}
      {snapshot.paymentRequests.map((order) => {
        const payments = snapshot.transactions.filter((t) => t.paymentRequestId === order.id);
        return (
          <article key={order.id} className="rounded-xl border border-slate-200 p-3">
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-bold">{order.description}</h3><span className="font-mono text-sm">{order.id}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">Phát hành {localTime(order.availableAt)} · Ví {order.issuerWalletId}</p>
            <p className="my-3 text-sm">{order.quantity} áo · Tổng trên đơn <strong>{money.format(order.amountVnd)}</strong></p>
            {!payments.length && <p className={emptyText}>Chưa thấy giao dịch thanh toán liên kết.</p>}
            {payments.map((tx) => {
              const matches = tx.amountVnd === order.amountVnd && tx.toWalletId === order.issuerWalletId;
              return (
                <div key={tx.id} className="border-t pt-2">
                  <p className={matches ? "text-sm font-semibold text-emerald-700" : "text-sm font-semibold text-amber-800"}>
                    {matches ? "Khớp số tiền và ví nhận" : "Cần kiểm tra số tiền và ví nhận"}
                  </p>
                  <TransactionRow tx={tx} />
                </div>
              );
            })}
          </article>
        );
      })}
    </>
  );
}

function MoneyFlow({ snapshot }: { snapshot: Snapshot }) {
  const outgoing = snapshot.transactions.find(t => t.fromWalletId === snapshot.walletId && t.occurredAt.startsWith(snapshot.day));
  const order = outgoing && snapshot.paymentRequests.find(p => p.id === outgoing.paymentRequestId);
  const shared = outgoing && snapshot.destinations.find(d => d.walletId === outgoing.toWalletId && d.sources.length > 1);
  const report = snapshot.reports[0];
  const evidence = report ? { href: "#trinh-bao", label: "Xem trình báo của " + report.reporterWalletId }
    : order ? { href: "#don-hang", label: "Đối soát đơn " + order.id }
    : shared ? { href: "#vi-chung-dich", label: "Xem " + shared.sources.length + " ví cùng chuyển về " + shared.walletId }
    : { href: "#so-giao-dich", label: "Mở sổ giao dịch" };
  return <section className="flow-panel" aria-label="Dòng tiền trong ngày">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Dòng tiền trong ngày</h2>
      <span className="flex items-center gap-1.5 text-sm text-pink-100"><Clock3 size={15} aria-hidden /> Đến {snapshot.asOf.slice(11, 16)}</span>
    </div>
    <div className="fund-path">
      <div><Users aria-hidden /><strong>{snapshot.senderCount} ví gửi</strong><span>{money.format(snapshot.receivedVnd)} tiền vào</span></div>
      <ArrowRight className="fund-arrow" aria-hidden />
      <div className="fund-center"><Wallet aria-hidden /><strong>{snapshot.walletId}</strong><span>Ví đang điều tra</span></div>
      <ArrowRight className="fund-arrow" aria-hidden />
      <div><Landmark aria-hidden /><strong>{outgoing?.toWalletId ?? "Chưa chuyển"}</strong><span>{outgoing ? money.format(outgoing.amountVnd) + " chuyển đi" : "Trong ngày"}</span></div>
    </div>
    <a className="flow-source" href={evidence.href}>{evidence.label}<ArrowRight size={16} aria-hidden /></a>
  </section>;
}

export function CaseWorkspace({ checkoutWallet }: { checkoutWallet?: CaseWalletId }) {
  const [caseId, setCaseId] = useState(caseDirectory.find(c => c.walletId === checkoutWallet)?.id ?? caseDirectory[0].id);
  const [time, setTime] = useState(checkoutWallet ? "11:25" : "11:09");
  const [hideOrders, setHideOrders] = useState(false);
  const params = useSearchParams();
  const variant = params.get("variant") === "varied" ? "varied" : "fixed";
  function selectAmounts(value: string) {
    const url = new URL(window.location.href);
    if (value === "varied") url.searchParams.set("variant", value);
    else url.searchParams.delete("variant");
    window.history.replaceState(null, "", url);
  }
  const asOf = "2026-11-20T" + time + ":00+07:00";
  const available = getCaseSnapshot(caseId, asOf, [], variant);
  const hiddenEvidenceIds = hideOrders ? available.paymentRequests.map((p) => p.id) : [];
  const snapshot = hideOrders ? getCaseSnapshot(caseId, asOf, hiddenEvidenceIds, variant) : available;

  return (
    <div className="space-y-4 text-slate-900">
      <header className="flex flex-wrap items-end justify-between gap-5 border-b border-stone-200 pb-5">
        <div>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Hồ sơ điều tra <span className="text-momo">{snapshot.walletId}</span></h1>
          <p className="mt-2 text-sm text-slate-600">Dữ liệu mô phỏng · 20/11/2026 · GMT+7</p>
          <label className="mt-3 flex flex-wrap items-center gap-2 text-sm">Số tiền các khoản thu
            <select className="rounded-lg border p-2" value={variant} onChange={e => selectAmounts(e.target.value)}>
              <option value="fixed">Ca gốc · 250.000đ mỗi khoản</option>
              <option value="varied">Dao động · 100.000đ đến 500.000đ</option>
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn hồ sơ">
          {caseDirectory.map((item) => (
            <button key={item.id} aria-pressed={caseId === item.id} onClick={() => { setCaseId(item.id); setHideOrders(false); }}
              className={"rounded-xl border px-4 py-2 text-left " + (caseId === item.id ? "border-momo bg-momo-tint text-momo-dark" : "border-stone-200 bg-white hover:border-momo")}>
              <span className="block text-xs">{item.id}</span>
              <strong className="text-lg">{item.walletId}</strong>
            </button>
          ))}
        </div>
      </header>

      <div className="grid items-stretch gap-4 lg:grid-cols-[1.12fr_1fr]">
      <MoneyFlow snapshot={snapshot} />
      <section className={card}>
        <h2 className={sectionTitle}><Clock3 size={18} aria-hidden /> Mốc điều tra</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn thời điểm">
          {times.map((item) => (
            <button key={item} onClick={() => setTime(item)} aria-pressed={time === item}
              className={"rounded-lg border px-3 py-1.5 tabular-nums text-sm font-medium " + (time === item ? "border-momo bg-momo text-white" : "border-slate-200 hover:border-momo")}>{item}</button>
          ))}
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t pt-3">
          {[
            ["Ví gửi trong ngày", snapshot.senderCount],
            ["Tổng nhận", money.format(snapshot.receivedVnd)],
            ["Tổng chuyển đi", money.format(snapshot.sentVnd)],
            ["Chênh lệch trong ngày", money.format(snapshot.receivedVnd - snapshot.sentVnd)],
          ].map(([label, value]) => <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 text-lg font-bold tabular-nums">{value}</dd></div>)}
        </dl>
      </section>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-2">
      <CaseDecisions key={caseId + time + hideOrders + variant + "-decision"} snapshot={snapshot} />
      <InvestigationCopilot key={caseId + time + hideOrders + variant} snapshot={snapshot} hiddenEvidenceIds={hiddenEvidenceIds} />
      </div>
      <div key={caseId + time + hideOrders + "-evidence"} className="grid items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <section id="don-hang" className={card}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-bold"><FileText size={18} aria-hidden /> Đối soát đơn hàng</h2>
              {available.paymentRequests.length > 0 && <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={hideOrders} onChange={(e) => setHideOrders(e.target.checked)} /> Ẩn chứng từ
              </label>}
            </div>
            <OrderEvidence snapshot={snapshot} />
          </section>
          <Destinations snapshot={snapshot} />
          <section id="trinh-bao" className={card}>
            <h2 className={sectionTitle}><Inbox size={18} aria-hidden /> Trình báo của người gửi</h2>
            {!snapshot.reports.length && <p className={emptyText}>Chưa ghi nhận trình báo tại thời điểm này.</p>}
            {snapshot.reports.map((report) => (
              <article key={report.id}>
                <h3 className="text-sm font-semibold">{report.id} · {localTime(report.availableAt)}</h3>
                <p className="my-2 text-sm">{report.reporterWalletId} · “{report.statement}”</p>
                <TransactionRow tx={snapshot.transactions.find((t) => t.id === report.transactionId)!} />
              </article>
            ))}
          </section>
        </div>
        <Ledger snapshot={snapshot} />
      </div>
    </div>
  );
}
