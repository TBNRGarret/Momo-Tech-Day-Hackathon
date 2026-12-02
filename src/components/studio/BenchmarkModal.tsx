import React from "react";
import { BENCHMARK_SUMMARY_METRICS as metrics } from "@/data/benchmark-dataset";

interface BenchmarkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BenchmarkModal: React.FC<BenchmarkModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 shadow-2xl relative overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <div>
            <h3 className="font-bold text-base text-slate-900">
              Benchmark · Số liệu mô phỏng (mock)
            </h3>
            <p className="text-xs text-slate-500">
              Các tỷ lệ và độ trễ bên dưới là giá trị đặt sẵn để minh họa 100 kịch bản giả lập.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Benchmark Results Table */}
        <div className="overflow-x-auto mb-4 border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Mô hình can thiệp</th>
                <th className="py-2.5 px-3 font-semibold text-center">Bỏ qua cảnh báo</th>
                <th className="py-2.5 px-3 font-semibold text-center">Ngăn chặn mất tiền</th>
                <th className="py-2.5 px-3 font-semibold text-center">Chặn nhầm GD sạch</th>
                <th className="py-2.5 px-3 font-semibold text-center">Độ trễ trung bình</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {/* Baseline A */}
              <tr className="hover:bg-slate-50/50">
                <td className="py-3 px-3">
                  <div className="font-semibold text-slate-800">{metrics.baselineA.name}</div>
                  <div className="text-[11px] text-slate-500">Cảnh báo tĩnh phổ biến hiện nay</div>
                </td>
                <td className="py-3 px-3 text-center text-rose-600 font-bold tabular-nums">
                  {metrics.baselineA.warningIgnoredRate}%
                </td>
                <td className="py-3 px-3 text-center text-slate-700 tabular-nums">
                  {metrics.baselineA.scamLossPreventionRate}%
                </td>
                <td className="py-3 px-3 text-center text-emerald-600 tabular-nums">
                  0%
                </td>
                <td className="py-3 px-3 text-center text-slate-600 font-mono">
                  {metrics.baselineA.avgDecisionTimeSec}s
                </td>
              </tr>

              {/* Baseline B */}
              <tr className="hover:bg-slate-50/50">
                <td className="py-3 px-3">
                  <div className="font-semibold text-slate-800">{metrics.baselineB.name}</div>
                  <div className="text-[11px] text-slate-500">Cảnh báo theo ngưỡng & rules cứng</div>
                </td>
                <td className="py-3 px-3 text-center text-amber-600 font-bold tabular-nums">
                  {metrics.baselineB.warningIgnoredRate}%
                </td>
                <td className="py-3 px-3 text-center text-slate-700 tabular-nums">
                  {metrics.baselineB.scamLossPreventionRate}%
                </td>
                <td className="py-3 px-3 text-center text-rose-600 font-bold tabular-nums">
                  {metrics.baselineB.cleanFrictionRate}% (Báo nhầm cao)
                </td>
                <td className="py-3 px-3 text-center text-slate-600 font-mono">
                  {metrics.baselineB.avgDecisionTimeSec}s
                </td>
              </tr>

              {/* System C: Cognitive Shield */}
              <tr className="bg-emerald-50/40 border-l-4 border-l-emerald-500">
                <td className="py-3 px-3">
                  <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                    <span>{metrics.systemC.name}</span>
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] px-1.5 py-0.5 rounded font-semibold">
                      Lõi AI
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-800">Can thiệp phản tư thích ứng theo ngữ cảnh</div>
                </td>
                <td className="py-3 px-3 text-center text-emerald-700 font-bold tabular-nums">
                  {metrics.systemC.warningIgnoredRate}%
                </td>
                <td className="py-3 px-3 text-center text-emerald-700 font-bold tabular-nums">
                  {metrics.systemC.scamLossPreventionRate}%
                </td>
                <td className="py-3 px-3 text-center text-emerald-700 font-bold tabular-nums">
                  {metrics.systemC.cleanFrictionRate}%
                </td>
                <td className="py-3 px-3 text-center text-emerald-800 font-mono font-bold">
                  +{metrics.systemC.avgDecisionTimeSec}s
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-4 py-2 rounded-lg transition-colors"
          >
            Đóng cửa sổ Benchmark
          </button>
        </div>
      </div>
    </div>
  );
};
