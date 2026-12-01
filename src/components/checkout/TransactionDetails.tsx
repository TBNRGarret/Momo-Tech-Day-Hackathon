import React from "react";
import { TransactionPayload } from "@/types";

interface TransactionDetailsProps {
  payload: TransactionPayload;
}

export const TransactionDetails: React.FC<TransactionDetailsProps> = ({ payload }) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 mb-4 shadow-sm">
      <div className="flex justify-between items-start gap-3 text-sm mb-2">
        <span className="text-slate-500 font-medium">Tài khoản thụ hưởng</span>
        <div className="text-right">
          <div className="font-semibold text-slate-900">{payload.recipientName}</div>
          <div className="text-xs text-slate-600 tabular-nums">{payload.recipientPhone}</div>
        </div>
      </div>

      <div className="flex justify-between items-baseline gap-3 text-sm mb-3">
        <span className="text-slate-500 font-medium">Ngân hàng</span>
        <span className="text-slate-800 font-medium text-right text-xs">{payload.bankName}</span>
      </div>

      <div className="py-2 border-y border-slate-100 my-2">
        <div className="text-xs text-slate-600 font-medium">Số tiền chuyển</div>
        <div className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
          {payload.amount.toLocaleString("vi-VN")} <span className="text-base font-medium text-slate-600">đ</span>
        </div>
      </div>

      <div className="flex justify-between items-baseline gap-3 text-sm pt-1">
        <span className="text-slate-500 font-medium">Lời nhắn</span>
        <span className="max-w-[67%] break-words text-right text-sm leading-relaxed text-slate-800">
          "{payload.memo}"
        </span>
      </div>
    </div>
  );
};
