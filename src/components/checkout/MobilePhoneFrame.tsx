import React from "react";
import Image from "next/image";

interface MobilePhoneFrameProps {
  children: React.ReactNode;
  clock?: string;
}

export const MobilePhoneFrame: React.FC<MobilePhoneFrameProps> = ({ children, clock = "09:41" }) => {
  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[400px] flex-col overflow-hidden rounded-[28px] border border-pink-100 bg-white shadow-xl shadow-pink-950/10">
      {/* iOS/Android Status Bar */}
      <div className="h-10 bg-white flex items-center justify-between px-5 text-xs font-semibold text-slate-700 border-b border-slate-100 select-none">
        <span>{clock}</span>
        <div className="flex items-center gap-1.5 font-mono text-[11px]">
          <span>5G</span>
          <span className="w-4 h-2 border border-slate-700 rounded-sm inline-block relative after:content-[''] after:absolute after:inset-0.5 after:bg-slate-700" />
        </div>
      </div>

      {/* MoMo Header Bar */}
      <div className="flex items-center gap-3 border-b border-pink-100 bg-momo-tint px-5 py-4">
        <Image src="/brand/momo.png" width={44} height={44} alt="MoMo" unoptimized />
        <div>
          <p className="font-bold text-momo-dark">Xác nhận chuyển tiền</p>
          <p className="text-xs text-slate-600">Ví MoMo · Giao dịch mô phỏng</p>
        </div>
      </div>

      {/* Scrollable Mobile Body */}
      <div className="flex-1 bg-gradient-to-b from-pink-50 to-stone-50 p-3.5">
        {children}
      </div>
    </div>
  );
};
