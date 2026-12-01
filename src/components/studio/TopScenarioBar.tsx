import React from "react";
import { PRESET_SCENARIOS } from "@/data/presets";

interface TopScenarioBarProps {
  activeScenarioId: string;
  onSelectScenario: (id: string) => void;
  onOpenBenchmark: () => void;
}

export const TopScenarioBar: React.FC<TopScenarioBarProps> = ({
  activeScenarioId,
  onSelectScenario,
  onOpenBenchmark,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 mb-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-sm font-semibold text-slate-700 mr-1">
          Kịch bản kiểm thử:
        </span>

        {Object.values(PRESET_SCENARIOS).map((preset) => {
          const isActive = activeScenarioId === preset.id;
          return (
            <button
              key={preset.id}
              aria-pressed={isActive}
              onClick={() => onSelectScenario(preset.id)}
              className={`text-xs font-medium px-3.5 py-1.5 rounded-lg border transition-all flex items-center gap-2 ${
                isActive
                  ? "bg-momo-tint border-momo text-momo-dark"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  preset.badgeColor === "rose"
                    ? "bg-rose-500"
                    : preset.badgeColor === "amber"
                    ? "bg-amber-500"
                    : "bg-emerald-500"
                }`}
              />
              {preset.title}
            </button>
          );
        })}
      </div>

      <button
        onClick={onOpenBenchmark}
        className="bg-white border border-stone-300 hover:border-momo text-slate-800 font-semibold text-xs px-4 py-2 rounded-lg flex items-center gap-2 transition-colors shadow-sm"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
          />
        </svg>
        So sánh Benchmark 3 Baseline
      </button>
    </div>
  );
};

