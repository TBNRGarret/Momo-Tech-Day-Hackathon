import React, { useEffect, useRef } from "react";
import { CHECKOUT_RESULTS, MODEL_RESULTS, type ResultRow } from "@/data/evaluation-results";

interface BenchmarkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const afterTone: Record<ResultRow["change"], string> = {
  better: "font-semibold text-emerald-700",
  worse: "font-semibold text-rose-700",
  same: "text-slate-900",
};

function ResultsTable({ caption, beforeLabel, afterLabel, rows }: { caption: string; beforeLabel: string; afterLabel: string; rows: ResultRow[] }) {
  return (
    <table className="w-full table-fixed text-left text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead className="border-b border-slate-200 text-xs text-slate-600">
        <tr>
          <th scope="col" className="py-2 pr-3 font-medium">Chỉ số</th>
          <th scope="col" className="w-16 py-2 px-2 text-right font-medium sm:w-28 sm:px-3">{beforeLabel}</th>
          <th scope="col" className="w-[4.5rem] py-2 pl-2 text-right font-medium text-slate-900 sm:w-32 sm:pl-3">{afterLabel}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row" className="py-2.5 pr-3 font-normal text-slate-800">
              {row.label}
              {row.note && <span className="mt-0.5 block text-xs text-slate-500">{row.note}</span>}
            </th>
            <td className="py-2.5 px-2 text-right align-top tabular-nums text-slate-600 sm:px-3">{row.before}</td>
            <td className={`py-2.5 pl-2 text-right align-top tabular-nums sm:pl-3 ${afterTone[row.change]}`}>{row.after}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Measured evaluation results (team-written test cases). Replaces the earlier mock benchmark. */
export const BenchmarkModal: React.FC<BenchmarkModalProps> = ({ isOpen, onClose }) => {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); opener?.focus(); };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div
        role="dialog" aria-modal="true" aria-labelledby="results-title" aria-describedby="results-scope"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <h2 id="results-title" className="text-lg font-bold tracking-tight text-slate-900">Kết quả đánh giá AI</h2>
            <p id="results-scope" className="mt-1 max-w-prose text-sm text-slate-600">
              Đo ngày 02/12/2026 với Amazon Nova Pro trên các ca kiểm thử do đội tự soạn. Chưa đo với người dùng thật.
            </p>
          </div>
          <button ref={closeRef} onClick={onClose} aria-label="Đóng cửa sổ" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800">
            <svg aria-hidden className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div className="space-y-7 overflow-y-auto px-4 py-5 sm:px-6">
          <section aria-labelledby="results-checkout">
            <h3 id="results-checkout" className="text-sm font-semibold text-slate-900">Người gửi thấy gì ở checkout</h3>
            <p className="mt-1 text-xs text-slate-600">
              25 ca giao dịch, cùng một lần gọi model cho mỗi ca. AI chỉ được nâng giao dịch mức 0–1 lên câu hỏi phòng ngừa; tạm hoãn vẫn do bộ luật quyết định.
            </p>
            <div className="mt-2">
              <ResultsTable caption="Checkout: chỉ bộ luật so với bộ luật cùng AI có kiểm soát" beforeLabel="Chỉ bộ luật" afterLabel="Bộ luật + AI" rows={CHECKOUT_RESULTS} />
            </div>
            <p className="mt-2 text-xs text-slate-600">
              Ở cả hai cấu hình, 2/13 giao dịch hợp lệ (phí môi giới, nộp phạt giao thông) vẫn bị hỏi lại vì từ khóa của bộ luật.
            </p>
          </section>

          <section aria-labelledby="results-model">
            <h3 id="results-model" className="text-sm font-semibold text-slate-900">Chọn model cho bản demo</h3>
            <p className="mt-1 text-xs text-slate-600">
              62 ca giữ riêng, viết trước khi sửa prompt. Các dòng “Model …” là đề xuất của model, chưa phải mức hiển thị ở checkout.
            </p>
            <div className="mt-2">
              <ResultsTable caption="Nova Lite với prompt cũ so với Nova Pro với prompt mới" beforeLabel="Nova Lite (trước)" afterLabel="Nova Pro (đang dùng)" rows={MODEL_RESULTS} />
            </div>
          </section>

          <section aria-labelledby="results-limits" className="rounded-xl bg-stone-50 px-4 py-3">
            <h3 id="results-limits" className="text-sm font-semibold text-slate-900">Giới hạn của số liệu</h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-700">
              <li>Ca kiểm thử là dữ liệu tổng hợp; đội tự viết cả ca và đáp án. Mẫu nhỏ: mỗi ca tương đương 4–14 điểm phần trăm.</li>
              <li>Đây là đầu ra của hệ thống, không phải tỷ lệ ngăn mất tiền hay tỷ lệ người dùng bỏ qua cảnh báo.</li>
              <li>Bộ 62 ca sau đó đã góp phần vào thiết kế lớp AI có kiểm soát, nên không còn là bộ kiểm thử chưa dùng.</li>
              <li>Chi tiết và dữ liệu gốc: <code className="font-mono">evaluation/HYBRID_DECISION_REPORT.md</code>, <code className="font-mono">evaluation/MODEL_SELECTION.md</code>.</li>
            </ul>
          </section>
        </div>

        <footer className="flex justify-end border-t border-slate-100 px-6 py-4">
          <button onClick={onClose} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">Đóng</button>
        </footer>
      </div>
    </div>
  );
};
