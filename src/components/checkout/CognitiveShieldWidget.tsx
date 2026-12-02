import React, { useState } from "react";
import { CoercionEvaluation, SocraticInquiry, SocraticOption } from "@/types";
import { SocraticChallenge } from "./SocraticChallenge";

interface CognitiveShieldWidgetProps {
  evaluation: Pick<CoercionEvaluation, "level">;
  pendingOrder?: boolean;
  inquiry: SocraticInquiry | null;
  onHoldTriggered: () => void;
  onProceedAnyway: () => void;
  onAnswerSelected: (option: SocraticOption) => void;
}

export const CognitiveShieldWidget: React.FC<CognitiveShieldWidgetProps> = ({
  evaluation,
  inquiry,
  onHoldTriggered,
  onProceedAnyway,
  onAnswerSelected,
  pendingOrder,
}) => {
  const [selectedOptId, setSelectedOptId] = useState<string | null>(null);
  const [isEscalatedToHold, setIsEscalatedToHold] = useState(false);

  const handleSelect = (option: SocraticOption) => {
    setSelectedOptId(option.id);
    onAnswerSelected(option);
    if (option.isCoercedAnswer) {
      setIsEscalatedToHold(true);
    } else {
      setIsEscalatedToHold(false);
    }
  };

  // Level 0: Benign / Safe Transaction
  if (evaluation.level === 0) {
    return (
      <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-4 shadow-sm transition-all">
        <div className="flex items-center gap-2 mb-2">
          <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          <span className="font-semibold text-sm text-emerald-900">Giao dịch an toàn</span>
        </div>
        <p className="text-xs text-emerald-800 leading-relaxed mb-3">
          Người nhận tin cậy và lịch sử giao dịch ổn định. Hệ thống không tạo thêm bước cản trở để giữ trải nghiệm mượt mà.
        </p>
        <button
          onClick={onProceedAnyway}
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs py-2.5 rounded-lg transition-colors shadow-sm"
        >
          Xác nhận chuyển tiền ngay
        </button>
      </div>
    );
  }

  // Level 1: Soft Awareness
  if (evaluation.level === 1 && !inquiry) {
    return (
      <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 shadow-sm">
        <div className="flex items-center gap-2 mb-1.5">
          <svg className="w-5 h-5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="font-semibold text-sm text-amber-900">Lưu ý trước khi chuyển tiền</span>
        </div>
        <p className="text-xs text-amber-800 leading-relaxed mb-3">
          Đây là lần đầu bạn chuyển tiền tới tài khoản này. Hãy xác nhận kỹ thông tin người nhận.
        </p>
        <button
          onClick={onProceedAnyway}
          className="w-full bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs py-2.5 rounded-lg transition-colors"
        >
          Tôi đã kiểm tra & Tiếp tục
        </button>
      </div>
    );
  }

  // Level 2 / 3: Active Socratic or Adaptive Hold
  return (
    <div
      className={`border rounded-xl p-4 shadow-md transition-all ${
        isEscalatedToHold ? "bg-rose-50/70 border-rose-400" : "bg-white border-amber-400"
      }`}
    >
      <div className="flex items-center gap-2 mb-2">
        <svg
          className={`w-5 h-5 ${isEscalatedToHold ? "text-rose-600" : "text-amber-600"}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
          />
        </svg>
        <span className="font-bold text-sm text-slate-900">
          {isEscalatedToHold ? "Phát hiện nguy cơ lừa đảo khẩn cấp" : inquiry?.heading || "Xác minh an toàn nhận thức (AI Shield)"}
        </span>
      </div>

      <p className="text-xs text-slate-700 leading-relaxed mb-3">
        {isEscalatedToHold && pendingOrder ? "Bạn cho biết mình được yêu cầu nạp thêm tiền. Bạn có thể dừng lệnh để kiểm tra." : isEscalatedToHold ? (
          <span className="text-rose-800 font-medium">
            Bạn vừa xác nhận đang nghe chỉ đạo qua điện thoại. 100% trường hợp mạo danh cơ quan chức năng yêu cầu chuyển tiền là lừa đảo. Giao dịch được khuyến nghị tạm dừng ngay lập tức.
          </span>
        ) : (
          inquiry?.description || "Hệ thống phát hiện giao dịch có dấu hiệu bị hối thúc tâm lý bởi bên thứ ba."
        )}
      </p>

      {pendingOrder && <button onClick={onHoldTriggered}
        className="mb-3 w-full rounded-xl bg-momo px-3 py-3 text-sm font-semibold text-white hover:bg-momo-dark">Dừng để kiểm tra</button>}
      {inquiry && (
        <SocraticChallenge
          inquiry={inquiry}
          selectedOptionId={selectedOptId}
          onSelectOption={handleSelect}
        />
      )}

      {/* Safety Actions */}
      <div className="flex flex-col gap-2 pt-1">
        {!pendingOrder && <button
          onClick={onHoldTriggered}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-momo px-3 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-momo-dark"
        >
          <svg className="h-4 w-4 shrink-0" aria-hidden fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Tạm hoãn 15 phút
        </button>}

        <button
          disabled={!pendingOrder && (evaluation.level === 3 || !inquiry?.options.some(option => option.id === selectedOptId && !option.isCoercedAnswer))}
          onClick={onProceedAnyway}
          className="w-full bg-transparent text-slate-600 hover:text-slate-900 border border-slate-200 hover:border-slate-300 font-medium text-[11px] py-2 rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pendingOrder ? "Tiếp tục xác nhận mô phỏng" : "Tôi hiểu rủi ro và xác nhận tự chịu trách nhiệm"}
        </button>
      </div>
    </div>
  );
};
