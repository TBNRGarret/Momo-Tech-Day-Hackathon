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

export const RiskOpsConsole: React.FC<RiskOpsConsoleProps> = ({
  evaluation,
  initialPolicyCode,
  onPolicyApplied,
}) => {
  return (
    <div className="bg-obsidian-900 border border-obsidian-800 rounded-2xl overflow-hidden shadow-2xl text-slate-100 flex flex-col">
      {/* Console Header */}
      <div className="bg-obsidian-950 border-b border-obsidian-800 px-5 py-3.5 flex items-center justify-between select-none">
        <div className="flex items-center gap-3">
          <div className="font-semibold text-sm tracking-tight text-white flex items-center gap-2">
            <svg className="w-4 h-4 text-momo-light" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            Phân tích giao dịch
          </div>
          
        </div>

        {/* Pulsing Live Badge */}
        <div className="flex items-center gap-2 text-xs font-medium text-emerald-400 bg-emerald-950/40 border border-emerald-800/40 px-2.5 py-1 rounded-full">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Dữ liệu mô phỏng</span>
        </div>
      </div>

      {/* Console Body */}
      <div className="p-5 flex flex-col gap-4">
        {/* Real-time Telemetry Grid */}
        <TelemetryGrid evaluation={evaluation} />

        {/* Explainable AI Reasoning Trace */}
        <ReasoningTraceView evaluation={evaluation} />

        {/* Natural Language Policy Tuning Co-pilot */}
        <PolicyEditor initialPolicyCode={initialPolicyCode} onPolicyApplied={onPolicyApplied} />
      </div>
    </div>
  );
};

