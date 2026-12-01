"use client";

import Link from "next/link";
import { useState } from "react";
import { decisionKey, decisionOptions, warningScope, type Action } from "@/lib/risk-ops/decisions";
import { approve, replay, revoke, transferKey, useDemoSession } from "@/lib/risk-ops/demo-session";
import { createPendingTransfer } from "@/data/risk-ops-cases";
import type { getCaseSnapshot } from "@/lib/risk-ops/cases";
import { OriginalEvidence } from "./InvestigationCopilot";

const labels: Record<Action, string> = {
  warn: "Phê duyệt cảnh báo", request: "Yêu cầu bổ sung đơn hàng",
  close: "Đóng cảnh báo thu hộ", investigate: "Mở rộng điều tra",
};

export function CaseDecisions({ snapshot }: { snapshot: ReturnType<typeof getCaseSnapshot> }) {
  const { variant } = snapshot;
  const { session, error, run } = useDemoSession(variant);
  const [message, setMessage] = useState("");
  const [justification, setJustification] = useState("");
  const [duration, setDuration] = useState("");
  const scope = warningScope(snapshot);
  const history = session?.decisions.filter(d => d.caseId === snapshot.id && d.action === "warn" && d.justification && d.expiresAt && Date.parse(d.effectiveAt) <= Date.parse(snapshot.asOf)) ?? [];
  const options = decisionOptions(snapshot).sort((a, b) => Number(b.action === "warn") - Number(a.action === "warn"));
  const transfer = createPendingTransfer(snapshot.walletId);
  const outcome = session?.outcomes[transferKey(transfer)];
  return <section className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
    <h2 className="text-lg font-bold">Quyết định của chuyên viên</h2>
    <fieldset className="mt-3 rounded-xl border bg-stone-50 p-3 text-sm">
      <legend className="px-1 font-semibold">Căn cứ cảnh báo người gửi tiếp theo</legend>
      {[
        [scope.matched.length > 0, "Trình báo khớp người gửi và giao dịch gốc"],
        [Boolean(scope.candidate), "Lời kể được phân loại: bị yêu cầu nạp thêm để rút (nhãn hồ sơ mock)"],
        [scope.structureIds.length > 0, "Nhiều nguồn độc lập chuyển về đích chưa xác minh"],
      ].map(([ok, label]) => <p key={String(label)} className="py-1"><strong>{ok ? "✓ Đủ" : "— Chưa đủ"}</strong> · {label}</p>)}
      {snapshot.settlements.some(e => e.subject === snapshot.walletId) && <a href="#vi-chung-dich" className="font-semibold text-momo">Xem hồ sơ đối soát đã tiếp nhận</a>}
    </fieldset>
    {history.map(d => {
      const revoked = d.revokedAt && Date.parse(d.revokedAt) <= Date.parse(snapshot.asOf);
      const expired = Date.parse(d.expiresAt!) <= Date.parse(snapshot.asOf);
      return <article key={decisionKey(d)} className="mt-3 rounded-xl border p-3 text-sm">
        <p className="font-semibold">Đã ghi lúc {d.effectiveAt.slice(11,16)} · Phê duyệt cảnh báo {d.walletId}</p>
        <p>Căn cứ riêng · {d.justification}</p>
        <p>Hết hiệu lực · {new Date(d.expiresAt!).toLocaleTimeString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh",hour:"2-digit",minute:"2-digit"})}</p>
        {revoked ? <p>Đã thu hồi lúc {d.revokedAt!.slice(11,16)}</p> : expired ? <p>Đã hết hạn</p>
          : <button className="mt-2 rounded border px-3 py-2" onClick={() => void run(() => revoke(variant,d,snapshot.asOf))}>Thu hồi cảnh báo {d.walletId}</button>}
      </article>;
    })}
    {!options.length && <p className="mt-2 text-sm text-slate-600">Chưa đủ căn cứ để ghi quyết định ở mốc này.</p>}
    {options.map(option => {
      const existing = session?.decisions.find(d => decisionKey(d) === decisionKey(option));
      const visible = existing && Date.parse(existing.effectiveAt) <= Date.parse(snapshot.asOf);
      if (option.action === "warn" && visible) return null;
      return <article key={decisionKey(option)} className="mt-3 border-t py-3">
        <p className="text-sm"><strong>{option.walletId}</strong> · {option.reason}</p>
        <details className="my-2 text-sm"><summary className="cursor-pointer text-momo">Đối chiếu bằng chứng ({option.evidenceIds.length})</summary>
          {option.evidenceIds.map(id => <OriginalEvidence key={id} snapshot={snapshot} id={id} />)}
        </details>
        {option.action === "warn" && <div className="my-3 grid gap-2 text-sm">
          <label>Căn cứ riêng cho người gửi tiếp theo<textarea className="block w-full rounded border p-2" maxLength={500} required value={justification} onChange={e=>setJustification(e.target.value)} /></label>
          <label>Thời hạn cảnh báo <select className="rounded border p-1" required value={duration} onChange={e=>setDuration(e.target.value)}>
            <option value="">Chọn thời hạn</option>{[3,15,30].map(n=><option key={n} value={n}>{n} phút kể từ lúc duyệt</option>)}
          </select></label>
        </div>}
        {visible ? <p role="status" className="text-sm font-semibold text-emerald-800">
          Đã ghi lúc {existing.effectiveAt.slice(11, 16)} · {labels[option.action]} {option.walletId}
        </p> : <button disabled={!session || (option.action === "warn" && (!justification.trim() || !duration))} className="rounded-lg bg-momo px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
          onClick={() => existing ? setMessage("Phiên đã có quyết định ở mốc sau. Phát lại để thử một trình tự mới.") : void run(() => approve(variant, option.action === "warn" ? {...option, justification:justification.trim(), expiresAt:new Date(Date.parse(option.effectiveAt)+Number(duration)*60_000).toISOString()} : option))}>
          {labels[option.action]} {option.walletId}
        </button>}
      </article>;
    })}
    {snapshot.asOf >= transfer.createdAt && session && <p className="mt-2 text-sm">
      {transfer.id} · {outcome === "stopped" ? "Đã dừng để kiểm tra · Tiền chưa chuyển." : outcome === "confirmed" ? "Đã xác nhận trong mô phỏng." : "Chờ người gửi xác nhận."}
    </p>}
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-sm">
      <Link href={{ pathname: "/checkout", query: { wallet: snapshot.walletId, variant } }} className="font-semibold text-momo">Mở lệnh chờ lúc 11:25 →</Link>
      <button onClick={() => void run(async () => { await replay(variant); setMessage("Đã xóa quyết định và kết quả lệnh chờ của biến thể đang xem."); })} className="rounded-lg border px-3 py-2">Đặt lại phiên mô phỏng</button>
    </div>
    {(error || message) && <p role="status" className="mt-2 text-sm">{error || message}</p>}
  </section>;
}
