import React from "react";
import { CoercionEvaluation } from "@/types";
import { engineLabel } from "@/lib/ai/engine-label";

interface ReasoningTraceViewProps {
  evaluation: CoercionEvaluation;
}

export const ReasoningTraceView: React.FC<ReasoningTraceViewProps> = ({ evaluation }) => {
  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">Lập luận của trợ lý AI</h3>
        <span className="font-mono text-[11px] text-slate-500">{evaluation.traceId}</span>
      </div>
      <p className="mt-1 text-xs text-slate-600" data-testid="engine-label">
        Nguồn phân tích: <span className="font-medium text-slate-900">{engineLabel(evaluation.engine)}</span>
      </p>
      <ol className="mt-3 space-y-2.5">
        {evaluation.reasoningSteps.map((step, idx) => (
          <li key={idx} className="flex gap-3 text-sm leading-relaxed text-slate-700">
            <span aria-hidden className="w-4 shrink-0 text-right font-semibold tabular-nums text-slate-400">{idx + 1}</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};
