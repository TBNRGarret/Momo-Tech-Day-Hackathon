import React from "react";
import { CoercionEvaluation } from "@/types";
import { TelemetryGrid } from "./TelemetryGrid";
import { ReasoningTraceView } from "./ReasoningTraceView";
import { PolicyEditor } from "./PolicyEditor";

interface RiskOpsConsoleProps {
  evaluation: CoercionEvaluation;
  initialPolicyCode: string;
  onPolicyApplied: (code: string) => void;
}

/** Analyst view of the Studio transfer. Same light surface as the /risk-ops workspace. */
export const RiskOpsConsole: React.FC<RiskOpsConsoleProps> = ({
  evaluation,
  initialPolicyCode,
  onPolicyApplied,
}) => {
  return (
    <section aria-labelledby="studio-analysis" className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <h2 id="studio-analysis" className="text-lg font-bold tracking-tight text-slate-900">Phân tích giao dịch</h2>
        <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-slate-600">Dữ liệu mô phỏng</span>
      </header>
      <div className="divide-y divide-slate-100">
        <TelemetryGrid evaluation={evaluation} />
        <ReasoningTraceView evaluation={evaluation} />
        <PolicyEditor initialPolicyCode={initialPolicyCode} onPolicyApplied={onPolicyApplied} />
      </div>
    </section>
  );
};
