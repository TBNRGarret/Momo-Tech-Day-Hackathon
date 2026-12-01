"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";

export function StudioNav() {
  const path = usePathname();
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 md:px-8">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-momo text-white">
            <ShieldCheck size={24} aria-hidden />
          </span>
          <div className="leading-tight"><strong>Cognitive Shield</strong>
            <p className="text-xs text-slate-600">MoMo Tech Day · Bản demo</p>
          </div>
        </div>
        <nav aria-label="Không gian làm việc" className="flex gap-1 rounded-full bg-stone-100 p-1 text-sm font-semibold">
          {([["/risk-ops", "Điều tra Risk Ops"], ["/", "Mô phỏng chuyển tiền"]] as const).map(([href, label]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
              className={"rounded-full px-3 py-2 " + (path === href ? "bg-white text-momo shadow-sm" : "text-slate-600 hover:text-momo")}>{label}</Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
