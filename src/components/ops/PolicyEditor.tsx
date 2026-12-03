import React, { useState } from "react";
import type { AIEngineInfo } from "@/types";
import { engineLabel } from "@/lib/ai/engine-label";

interface PolicyEditorProps {
  initialPolicyCode: string;
  onPolicyApplied: (compiledRule: string) => void;
}

export const PolicyEditor: React.FC<PolicyEditorProps> = ({
  initialPolicyCode,
  onPolicyApplied,
}) => {
  const [naturalText, setNaturalText] = useState(
    "Nếu tài khoản nhận dưới 7 ngày và nội dung chứa từ khóa cơ quan nhà nước, luôn hỏi lại người gửi trước khi chuyển"
  );
  const [compiledCode, setCompiledCode] = useState(initialPolicyCode);
  const [isCompiling, setIsCompiling] = useState(false);
  const [engine, setEngine] = useState<AIEngineInfo | undefined>();
  const [failed, setFailed] = useState(false);

  const handleApply = async () => {
    setIsCompiling(true);
    setFailed(false);
    try {
      const res = await fetch("/api/policy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ naturalText }),
      });
      const data = await res.json();
      if (data.compiledCode) {
        setCompiledCode(data.compiledCode);
        setEngine(data.engine);
        onPolicyApplied(data.compiledCode);
      } else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setIsCompiling(false);
    }
  };

  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">Đề xuất quy tắc bằng tiếng Việt</h3>
        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">Đề xuất · cần duyệt</span>
      </div>
      <p className="mt-1 max-w-prose text-xs leading-relaxed text-slate-600">
        Trợ lý AI dịch chỉ thị của chuyên viên thành quy tắc đề xuất. Quy tắc không tự thay đổi chính sách đang chạy và cần chuyên viên duyệt trước khi triển khai.
      </p>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="policy-text" className="sr-only">Chỉ thị chính sách</label>
        <input
          id="policy-text"
          type="text"
          value={naturalText}
          onChange={(e) => setNaturalText(e.target.value)}
          placeholder="Nhập quy tắc chính sách mới bằng tiếng Việt..."
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-500 focus:border-momo focus:outline-none"
        />
        <button
          onClick={handleApply}
          disabled={isCompiling || naturalText.trim().length < 3}
          className="shrink-0 rounded-lg bg-momo px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-momo-dark disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {isCompiling ? "Đang dịch…" : "Tạo đề xuất"}
        </button>
      </div>

      <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-stone-50 p-3 font-mono text-xs leading-relaxed text-slate-800">{compiledCode}</pre>
      {failed && <p role="alert" className="mt-1.5 text-xs text-rose-700">Chưa dịch được chỉ thị. Hãy thử lại sau ít phút.</p>}
      {engine && <p className="mt-1.5 text-xs text-slate-600">Biên dịch bởi: {engineLabel(engine)}</p>}
    </div>
  );
};
