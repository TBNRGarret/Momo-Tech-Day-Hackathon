import React from "react";
import { SocraticInquiry, SocraticOption } from "@/types";

interface SocraticChallengeProps {
  inquiry: SocraticInquiry;
  selectedOptionId: string | null;
  onSelectOption: (option: SocraticOption) => void;
}

export const SocraticChallenge: React.FC<SocraticChallengeProps> = ({
  inquiry,
  selectedOptionId,
  onSelectOption,
}) => {
  return (
    <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3.5 mb-3.5">
      <div className="text-sm font-semibold text-amber-900 mb-2 leading-relaxed">
        {inquiry.question}
      </div>

      <div className="flex flex-col gap-2">
        {inquiry.options.map((opt) => {
          const isSelected = selectedOptionId === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => onSelectOption(opt)}
              className={`text-left text-sm p-2.5 rounded-lg border transition-all flex items-center justify-between gap-2 ${
                isSelected
                  ? "bg-amber-100 border-amber-500 font-semibold text-amber-950 shadow-sm"
                  : "bg-white border-amber-200 text-slate-800 hover:bg-amber-50 hover:border-amber-300"
              }`}
            >
              <span className="leading-snug">{opt.label}</span>
              <span
                className={`text-xs font-medium whitespace-nowrap ${
                  opt.isCoercedAnswer ? "text-rose-600 font-bold" : "text-slate-500"
                }`}
              >
                {opt.tag}
              </span>
            </button>
          );
        })}
      </div>

      {inquiry.educationalTip && (
        <div className="mt-2.5 pt-2 border-t border-amber-200/60 text-xs text-amber-800 leading-normal">
          <span className="font-semibold">Lưu ý an toàn:</span> {inquiry.educationalTip}
        </div>
      )}
    </div>
  );
};
