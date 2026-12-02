"use client";

import { useEffect, useRef, useState } from "react";
import type { getCaseSnapshot } from "@/lib/risk-ops/cases";
import type { InvestigationAnswer } from "@/types/risk-ops";
import { modelLabel } from "@/lib/ai/engine-label";

type Snapshot = ReturnType<typeof getCaseSnapshot>;
const prompts = ["Điều gì ủng hộ giả thuyết thu hộ?", "Những ví nào cùng chuyển về một đích?", "Đã có ai trình báo?"];

function answerStatus(answer: InvestigationAnswer) {
  if (answer.mode === "openrouter") {
    return "OpenRouter · " + (answer.model || "Chưa có tên model phục vụ trong phản hồi.");
  }
  if (answer.mode === "bedrock") return "AWS Bedrock · " + modelLabel(answer.model);
  if (answer.mode === "openai") return "OpenAI";
  if (answer.reason !== "unavailable") return "Dự phòng · Tra cứu tại chỗ từ dữ liệu mô phỏng.";
  const requested = answer.requestedModel ? `OpenRouter (${answer.requestedModel}) · ` : "";
  const detail = answer.fallbackDetail || "Dịch vụ AI chưa trả về câu trả lời hợp lệ.";
  return `Dự phòng · ${requested}${detail} Đã tra cứu tại chỗ.`;
}

export function OriginalEvidence({ snapshot, id }: { snapshot: Snapshot; id: string }) {
  const tx = snapshot.transactions.find((t) => t.id === id);
  const order = snapshot.paymentRequests.find((p) => p.id === id);
  const report = snapshot.reports.find((r) => r.id === id);
  const edge = snapshot.settlements.find(e => e.id === id);
  if (!tx && !order && !report && !edge) return null;
  return (
    <article aria-label="Bằng chứng gốc" className="mt-3 rounded-lg border border-slate-300 bg-white p-3 text-sm">
      <h4 className="break-all font-mono font-semibold">{id}</h4>
      {edge && <><p>{edge.subject} → {edge.destination} · Đối soát tiền bán hàng</p><p>{edge.source}</p><p>Hiệu lực từ {edge.valid_from.slice(0,10)} · Risk Ops biết lúc {edge.known_at.slice(11,16)} ngày {edge.known_at.slice(0,10)}</p></>}
      {tx && <><p>{tx.fromWalletId} → {tx.toWalletId} · {tx.amountVnd.toLocaleString("vi-VN")}đ</p>
        <p>Nội dung chuyển tiền · {tx.memo || "(để trống)"}</p><time>{tx.occurredAt}</time></>}
      {order && <><p>{order.issuerWalletId} · {order.description} · {order.quantity} áo · {order.amountVnd.toLocaleString("vi-VN")}đ</p><time>{order.availableAt}</time></>}
      {report && <><p>{report.reporterWalletId} · {report.statement}</p><time>{report.availableAt}</time></>}
    </article>
  );
}

export function InvestigationCopilot({ snapshot, hiddenEvidenceIds }: { snapshot: Snapshot; hiddenEvidenceIds: string[] }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<InvestigationAnswer | null>(null);
  const [submitted, setSubmitted] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [source, setSource] = useState<{ row: number; id: string } | null>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function ask(text: string) {
    const query = text.trim();
    if (!query) return;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setPending(true); setError(""); setAnswer(null); setSource(null); setQuestion(query); setSubmitted(query);
    try {
      const res = await fetch("/api/investigate", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
        body: JSON.stringify({ caseId: snapshot.id, asOf: snapshot.asOf, variant: snapshot.variant, hiddenEvidenceIds, question: query }),
      });
      if (res.status === 429) {
        const seconds = Number(res.headers.get("Retry-After")) || 60;
        if (!controller.signal.aborted) setError(`Đã đạt giới hạn câu hỏi Copilot. Vui lòng thử lại sau ${seconds} giây.`);
        return;
      }
      if (!res.ok) throw new Error();
      const data: InvestigationAnswer = await res.json();
      if (!controller.signal.aborted) setAnswer(data);
    } catch {
      if (!controller.signal.aborted) setError("Chưa kết nối được với máy chủ. Bạn có thể gửi lại câu hỏi.");
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-5">
      <h2 className="text-lg font-bold">Copilot điều tra</h2>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void ask(question); }}>
        <input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={600} aria-label="Câu hỏi điều tra"
          placeholder="Hỏi về bằng chứng trong hồ sơ…" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" />
        <button disabled={pending || !question.trim()} className="rounded-lg bg-momo px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Gửi câu hỏi</button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        {prompts.map((prompt) => <button key={prompt} onClick={() => void ask(prompt)} className="rounded-lg border px-2 py-1 text-left text-xs text-slate-700 hover:border-momo">{prompt}</button>)}
      </div>
      <div role="status" className="mt-2 text-sm text-slate-600">
        {pending && "Đang đối chiếu bằng chứng…"}{error}
        {answer && answerStatus(answer)}
      </div>
      {answer && <div className="mt-3 space-y-3 border-t pt-3 text-sm">
        <h3 className="font-bold">{submitted}</h3>
        {answer.findings.map((finding, i) => <div key={i}>
          <p>{finding.text}</p>
          {finding.evidenceIds.length > 0 && <details className="mt-1">
            <summary className="cursor-pointer font-semibold text-momo">Bằng chứng gốc ({finding.evidenceIds.length})</summary>
            <div className="mt-1 flex max-h-36 flex-wrap gap-1 overflow-auto">
              {finding.evidenceIds.map((id) => <button key={id} onClick={() => setSource({ row: i, id })}
                className="break-all rounded border bg-slate-50 p-1.5 font-mono text-xs hover:border-momo">{id}</button>)}
            </div>
            {source?.row === i && <OriginalEvidence snapshot={snapshot} id={source.id} />}
          </details>}
        </div>)}
        {answer.limitation && <p className="rounded-lg bg-amber-50 p-3">{answer.limitation}</p>}
      </div>}
    </section>
  );
}
