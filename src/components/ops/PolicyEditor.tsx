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
    "Nếu tài khoản nhận dưới 7 ngày và nội dung chứa từ khóa cơ quan nhà nước, luôn kích hoạt can thiệp phản tư Socratic"
  );
  const [compiledCode, setCompiledCode] = useState(initialPolicyCode);
  const [isCompiling, setIsCompiling] = useState(false);
  const [engine, setEngine] = useState<AIEngineInfo | undefined>();

  const handleApply = async () => {
    setIsCompiling(true);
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
      }
    } catch (err) {
      console.error("Lỗi biên dịch chính sách:", err);
    } finally {
      setIsCompiling(false);
    }
  };

  return (
    <div className="bg-obsidian-850 border border-obsidian-800 rounded-xl p-4">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-semibold text-white">
          Natural Language Policy Tuning (Chuyên viên Risk điều chỉnh chính sách)
        </span>
        <span className="text-[10px] font-mono text-amber-300 bg-amber-950/60 border border-amber-800/80 px-2 py-0.5 rounded">
          Đề xuất · cần duyệt
        </span>
      </div>

      <p className="text-[11px] text-slate-400 mb-3 leading-relaxed">
        Chuyên viên có thể nhập chỉ thị rủi ro bằng tiếng Việt tự nhiên. AI Copilot dịch chỉ thị thành quy tắc đề xuất; quy tắc không tự thay đổi chính sách đang chạy và cần chuyên viên duyệt trước khi triển khai.
      </p>

      <div className="flex gap-2 mb-2.5">
        <input
          type="text"
          value={naturalText}
          onChange={(e) => setNaturalText(e.target.value)}
          placeholder="Nhập quy tắc chính sách mới bằng tiếng Việt..."
          className="flex-1 bg-obsidian-900 border border-obsidian-700 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition-colors"
        />
        <button
          onClick={handleApply}
          disabled={isCompiling}
          className="bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white font-semibold text-xs px-4 py-2 rounded-lg transition-colors shrink-0"
        >
          {isCompiling ? "Đang dịch..." : "Áp dụng Policy"}
        </button>
      </div>

      <div className="bg-obsidian-900 border border-obsidian-800 rounded-lg p-2.5 font-mono text-[11px] text-emerald-400 overflow-x-auto whitespace-pre-wrap leading-relaxed">
        {compiledCode}
      </div>
      {engine && <p className="mt-1.5 text-[11px] text-slate-400">Biên dịch bởi: {engineLabel(engine)}</p>}
    </div>
  );
};
