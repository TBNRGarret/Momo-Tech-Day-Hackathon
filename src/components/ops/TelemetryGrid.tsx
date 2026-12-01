import React from "react";
import { CoercionEvaluation } from "@/types";

interface TelemetryGridProps {
  evaluation: CoercionEvaluation;
}

export const TelemetryGrid: React.FC<TelemetryGridProps> = ({ evaluation }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
      {/* Metric 1: Coercion Score */}
      <div className="bg-obsidian-850 border border-obsidian-800 rounded-xl p-3.5">
        <div className="text-xs font-semibold text-slate-400 mb-1">
          Chỉ số áp lực thao túng
        </div>
        <div
          className={`text-2xl font-bold tracking-tight tabular-nums ${
            evaluation.scoreClass === "danger"
              ? "text-rose-500"
              : evaluation.scoreClass === "warning"
              ? "text-amber-500"
              : "text-emerald-500"
          }`}
        >
          {evaluation.score} <span className="text-sm font-normal text-slate-500">/ 100</span>
        </div>
        <div className="text-xs text-slate-400 mt-1">
          {evaluation.scoreLabel}
        </div>
      </div>

      {/* Metric 2: Intervention Level */}
      <div className="bg-obsidian-850 border border-obsidian-800 rounded-xl p-3.5">
        <div className="text-xs font-semibold text-slate-400 mb-1">
          Cấp độ can thiệp
        </div>
        <div
          className={`text-lg font-bold tracking-tight leading-snug ${
            evaluation.level >= 2
              ? "text-amber-400"
              : evaluation.level === 1
              ? "text-blue-400"
              : "text-emerald-400"
          }`}
        >
          {evaluation.levelName}
        </div>
        <div className="text-xs text-slate-400 mt-1">
          {evaluation.level >= 2 ? "Can thiệp tầng nhận thức" : "Can thiệp thụ động"}
        </div>
      </div>

      {/* Metric 3: Friction Delta */}
      <div className="bg-obsidian-850 border border-obsidian-800 rounded-xl p-3.5">
        <div className="text-xs font-semibold text-slate-400 mb-1">
          Đánh đổi trải nghiệm
        </div>
        <div className="text-2xl font-bold text-emerald-400 tracking-tight tabular-nums">
          +{evaluation.frictionSeconds}s
        </div>
        <div className="text-xs text-slate-400 mt-1">
          {evaluation.frictionSeconds === 0 ? "0s ma sát cho GD sạch" : "Ma sát tối ưu cho rủi ro cao"}
        </div>
      </div>
    </div>
  );
};
