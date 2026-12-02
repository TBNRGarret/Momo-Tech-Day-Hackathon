import React from "react";
import { CoercionEvaluation } from "@/types";
import { engineLabel } from "@/lib/ai/engine-label";

interface ReasoningTraceViewProps {
  evaluation: CoercionEvaluation;
}

export const ReasoningTraceView: React.FC<ReasoningTraceViewProps> = ({ evaluation }) => {
  return (
    <div className="bg-obsidian-850 border border-obsidian-800 rounded-xl overflow-hidden">
      <div className="px-4 py-2.5 bg-black/20 border-b border-obsidian-800 flex items-center justify-between">
        <h4 className="text-xs font-semibold text-slate-200">
          Lập luận thời gian thực của AI (Explainable Trace)
        </h4>
        <span className="text-[11px] font-mono text-slate-400 bg-obsidian-900 px-2 py-0.5 rounded border border-obsidian-800">
          {evaluation.traceId}
        </span>
      </div>

      <p className="px-4 pt-3 text-[11px] text-slate-400" data-testid="engine-label">
        Nguồn phân tích: <span className="text-slate-200">{engineLabel(evaluation.engine)}</span>
      </p>

      <div className="p-4 space-y-3">
        {evaluation.reasoningSteps.map((step, idx) => (
          <div key={idx} className="flex items-start gap-3">
            <span className="w-5 h-5 rounded-full bg-obsidian-800 text-amber-400 font-mono text-[11px] flex items-center justify-center shrink-0 mt-0.5 font-bold border border-obsidian-700">
              {idx + 1}
            </span>
            <div className="text-xs text-slate-300 leading-relaxed font-sans">
              {step}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
