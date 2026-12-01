"use client";

import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { createPendingTransfer } from "@/data/risk-ops-cases";
import { PRESET_SCENARIOS } from "@/data/presets";
import { warningFor } from "@/lib/risk-ops/decisions";
import { finishTransfer, transferKey, useDemoSession } from "@/lib/risk-ops/demo-session";
import type { AmountVariant, CaseWalletId } from "@/types/risk-ops";
import { CognitiveShieldWidget } from "./CognitiveShieldWidget";
import { MobilePhoneFrame } from "./MobilePhoneFrame";

const inquiry = {
  ...PRESET_SCENARIOS.job.defaultSocratic!,
  heading: "Cảnh báo nạp tiền làm nhiệm vụ",
  description: "Đã có trình báo liên quan đến ví nhận và yêu cầu nạp tiền để rút hoa hồng.",
  question: "Có ai yêu cầu bạn nạp thêm tiền để hoàn thành nhiệm vụ hoặc rút hoa hồng không?",
};

export function PendingCheckout({ wallet, variant }: { wallet: CaseWalletId; variant: AmountVariant }) {
  const { session, error, run } = useDemoSession(variant);
  const transfer = createPendingTransfer(wallet);
  const warning = session && warningFor(transfer, session.decisions);
  const outcome = session?.outcomes[transferKey(transfer)];
  const finish = (value: "stopped" | "confirmed") => void run(() => finishTransfer(variant, transfer, value, Boolean(warning)));
  return <main className="mx-auto grid max-w-5xl items-start gap-5 p-4 md:grid-cols-[1fr_400px] md:gap-10 md:p-8">
    <header className="md:pt-10">
    <p className="mb-2 text-sm font-semibold text-momo">20/11/2026 · 11:25 (GMT+7)</p>
    <h1 className="text-3xl font-bold tracking-tight md:text-5xl">Lệnh chờ chuyển tiền</h1>
    <p className="mt-4 text-sm text-slate-600">Chọn ví nhận để đối chứng cùng một lệnh 5 triệu đồng.</p>
    <nav aria-label="Ví nhận đối chứng" className="my-4 flex gap-2">
      {(["W201", "W101"] as const).map(id => <Link key={id} href={{ pathname: "/checkout", query: { wallet: id, variant } }} aria-current={id === wallet ? "page" : undefined}
        className={"rounded-lg border px-4 py-2 text-sm font-semibold " + (id === wallet ? "border-momo bg-momo-tint text-momo-dark" : "bg-white")}>{id}</Link>)}
    </nav>
    <Link href={{ pathname: "/risk-ops", query: { checkout: wallet, variant } }} className="inline-flex items-center gap-2 text-sm font-semibold text-momo"><ArrowLeft size={16} aria-hidden />Quay về hồ sơ Risk Ops</Link>
    </header>
    <MobilePhoneFrame clock={transfer.createdAt.slice(11, 16)}>
      <section className="mb-3 rounded-2xl border border-pink-100 bg-white p-4 shadow-sm">
        <p className="text-sm text-slate-600">Số tiền chuyển</p>
        <h2 className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{transfer.amountVnd.toLocaleString("vi-VN")}đ</h2>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-2 border-t pt-3 text-sm">
          <dt>Ví gửi</dt><dd className="text-right font-mono">{transfer.fromWalletId}</dd>
          <dt>Ví nhận</dt><dd className="text-right font-mono">{transfer.toWalletId}</dd>
          <dt>Lời nhắn</dt><dd className="text-right">{transfer.memo}</dd>
          <dt>Mã lệnh</dt><dd className="text-right font-mono">{transfer.id}</dd>
        </dl>
        {warning && !outcome && <p className="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900"><ShieldAlert size={18} aria-hidden />Ví nhận có trình báo đã đối chiếu</p>}
      </section>
      {error && <p role="alert" className="mb-3 text-sm text-red-700">{error}</p>}
      {!session ? <p role="status">Đang tra quyết định…</p> : outcome ? <p role="status" className="rounded-xl border bg-white p-4 font-semibold">
        {outcome === "stopped" ? "Đã dừng để kiểm tra · Tiền chưa chuyển." : "Đã xác nhận lệnh trong mô phỏng."}
      </p> : warning ? <CognitiveShieldWidget pendingOrder evaluation={{level: 2}} inquiry={inquiry}
        onHoldTriggered={() => finish("stopped")} onProceedAnyway={() => finish("confirmed")} onAnswerSelected={() => {}} />
      : <button onClick={() => finish("confirmed")} className="w-full rounded-lg bg-momo p-3 text-sm font-semibold text-white">Xác nhận chuyển tiền mô phỏng</button>}
    </MobilePhoneFrame>
  </main>;
}
