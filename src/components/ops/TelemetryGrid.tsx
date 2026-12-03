import React from "react";
import { CoercionEvaluation, InterventionLevel } from "@/types";

interface TelemetryGridProps {
  evaluation: CoercionEvaluation;
}

// Labels come from the level number, not from evaluation.levelName (an internal English name).
const LEVELS: Record<InterventionLevel, { name: string; detail: string; tone: string }> = {
  0: { name: "Cho qua", detail: "Không thêm bước nào", tone: "text-emerald-700" },
  1: { name: "Nhắc nhẹ", detail: "Lưu ý trước khi xác nhận", tone: "text-slate-900" },
  2: { name: "Hỏi lại trước khi chuyển", detail: "Người gửi trả lời một câu hỏi", tone: "text-amber-700" },
  3: { name: "Tạm hoãn 15 phút", detail: "Tiền chưa được chuyển", tone: "text-rose-700" },
};

const scoreTone = { danger: "text-rose-700", warning: "text-amber-700", success: "text-emerald-700" } as const;

export const TelemetryGrid: React.FC<TelemetryGridProps> = ({ evaluation }) => {
  const escalation = evaluation.engine?.escalation;
  const aiRaised = Boolean(escalation?.escalated) && evaluation.level === escalation?.finalLevel;
  const level = LEVELS[evaluation.level];
  const seconds = Math.round(evaluation.frictionSeconds);

  return (
    <dl className="grid grid-cols-1 gap-y-4 px-5 py-4 sm:grid-cols-3 sm:divide-x sm:divide-slate-100">
      <div className="sm:pr-5">
        <dt className="text-xs font-medium text-slate-500">Mức can thiệp</dt>
        <dd className={`mt-1 text-lg font-bold leading-snug tracking-tight ${aiRaised ? "text-amber-700" : level.tone}`}>
          {aiRaised ? "Câu hỏi phòng ngừa" : level.name}
        </dd>
        <dd className="mt-0.5 text-xs text-slate-600">
          {aiRaised ? `AI nâng từ mức ${escalation?.ruleLevel} lên mức ${evaluation.level}` : `Mức ${evaluation.level} · ${level.detail}`}
        </dd>
      </div>
      <div className="sm:px-5">
        <dt className="text-xs font-medium text-slate-500">Điểm áp lực thao túng</dt>
        <dd className={`mt-1 text-lg font-bold tracking-tight tabular-nums ${scoreTone[evaluation.scoreClass]}`}>
          {evaluation.score}<span className="text-sm font-medium text-slate-500"> / 100</span>
        </dd>
        <dd className="mt-0.5 text-xs text-slate-600">{evaluation.scoreLabel}</dd>
      </div>
      <div className="sm:pl-5">
        <dt className="text-xs font-medium text-slate-500">Thời gian thêm cho người gửi</dt>
        <dd className="mt-1 text-lg font-bold tracking-tight tabular-nums text-slate-900">
          {seconds === 0 ? "0 giây" : `khoảng ${seconds} giây`}
        </dd>
        <dd className="mt-0.5 text-xs text-slate-600">{seconds === 0 ? "Giao dịch đi thẳng" : "Ước tính cho bước kiểm tra"}</dd>
      </div>
    </dl>
  );
};
