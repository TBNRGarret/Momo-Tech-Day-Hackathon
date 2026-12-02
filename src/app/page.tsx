"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

import { PRESET_SCENARIOS } from "@/data/presets";
import { CoercionEvaluation, ScenarioPreset, SocraticInquiry, SocraticOption } from "@/types";
import { TopScenarioBar } from "@/components/studio/TopScenarioBar";
import { BenchmarkModal } from "@/components/studio/BenchmarkModal";
import { MobilePhoneFrame } from "@/components/checkout/MobilePhoneFrame";
import { TransactionDetails } from "@/components/checkout/TransactionDetails";
import { CognitiveShieldWidget } from "@/components/checkout/CognitiveShieldWidget";
import { RiskOpsConsole } from "@/components/ops/RiskOpsConsole";

type Order = { phase: "ready" | "confirmed" | "cancelled" } | { phase: "held"; until: number; reason: string };
const holdDuration = 15 * 60_000;

function loadOrder(key: string): Order {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || "null");
    if (saved?.phase === "held" && Number.isFinite(saved.until) && typeof saved.reason === "string") return saved;
    if (saved?.phase === "confirmed" || saved?.phase === "cancelled") return { phase: saved.phase };
  } catch { /* Storage may be unavailable in private browsing. */ }
  return { phase: "ready" };
}

export default function Home() {
  const [selection, setSelection] = useState({ id: "police", revision: 0 });
  return <ScenarioStudio key={selection.revision} currentPreset={PRESET_SCENARIOS[selection.id]}
    onSelect={id => setSelection(prev => ({ id, revision: prev.revision + 1 }))} />;
}

function ScenarioStudio({ currentPreset, onSelect }: { currentPreset: ScenarioPreset; onSelect: (id: string) => void }) {
  const [assessment, setAssessment] = useState(currentPreset.defaultEvaluation);
  const [inquiry, setInquiry] = useState<SocraticInquiry | null>(currentPreset.defaultSocratic);
  const [policyCode, setPolicyCode] = useState(currentPreset.defaultCompiledPolicy);
  const [isBenchmarkOpen, setIsBenchmarkOpen] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [now, setNow] = useState(0);
  const [answered, setAnswered] = useState<SocraticInquiry | null>(null);
  const answeredRef = React.useRef(false);
  const storageKey = "studio-order-v1:" + currentPreset.id;

  useEffect(() => {
    setNow(Date.now());
    setOrder(loadOrder(storageKey));
    const controller = new AbortController();
    async function evaluate() {
      const post = (url: string, data: unknown) => fetch(url, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data), signal: controller.signal,
      });
      const res = await post("/api/evaluate", currentPreset.payload);
      if (!res.ok) return;
      const live: CoercionEvaluation = await res.json();
      if (controller.signal.aborted) return;
      setAssessment(live);
      if (live.level === 2) {
        const response = await post("/api/socratic", { payload: currentPreset.payload, evaluation: live });
        if (response.ok) {
          const { inquiry: question } = await response.json();
          // The server keeps the answer options fixed and may reword the question.
          // Swap the wording in only while the sender has not answered yet.
          if (question && !controller.signal.aborted && !answeredRef.current) setInquiry(question);
        }
      }
    }
    evaluate().catch(() => {}); // The preset is usable when the live service is unavailable.
    return () => controller.abort();
  }, [currentPreset, storageKey]);

  const saveOrder = React.useCallback((next: Order) => {
    try { sessionStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Keep the order in memory. */ }
    setOrder(next);
  }, [storageKey]);

  const beginHold = React.useCallback((reason: string) => {
    const start = Date.now();
    setNow(start);
    saveOrder({ phase: "held", until: start + holdDuration, reason });
  }, [saveOrder]);

  useEffect(() => {
    if (assessment.level === 3 && order?.phase === "ready") beginHold("Đánh giá giao dịch yêu cầu tạm hoãn.");
  }, [assessment.level, order, beginHold]);

  useEffect(() => {
    if (order?.phase !== "held") return;
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time >= order.until) window.clearInterval(timer);
    }, 500);
    return () => window.clearInterval(timer);
  }, [order]);

  const remaining = order?.phase === "held" ? Math.max(0, Math.ceil((order.until - now) / 1000)) : 0;
  const evaluation: CoercionEvaluation = order?.phase === "held" ? {
    ...assessment, level: 3, levelName: "Tạm hoãn (Level 3)",
    reasoningSteps: [...assessment.reasoningSteps, order.reason],
  } : assessment;

  function proceed() {
    if (!order) return;
    if (order.phase === "held") {
      if (Date.now() < order.until) return;
    } else if (order.phase !== "ready" || assessment.level === 3 ||
        (assessment.level === 2 && (!answered || answered !== inquiry))) return;
    if ((order.phase === "held" || assessment.level >= 2) &&
        !window.confirm("Bạn xác nhận tiếp tục chuyển tiền trong bản mô phỏng?")) return;
    saveOrder({ phase: "confirmed" });
  }

  function selectAnswer(option: SocraticOption) {
    if (order?.phase !== "ready") return;
    answeredRef.current = true;
    if (option.isCoercedAnswer) beginHold("Người gửi đã chọn: " + option.label);
    else setAnswered(inquiry);
  }
  const handlePolicyApplied = (compiledRule: string) => {
    setPolicyCode(compiledRule);
    alert(
      "ĐỀ XUẤT QUY TẮC (chưa áp dụng):\n\n" +
        compiledRule +
        "\n\nQuy tắc chỉ là đề xuất trong bản mô phỏng; chính sách đang chạy không thay đổi cho đến khi chuyên viên duyệt."
    );
  };

  return (
    <main className="mx-auto max-w-7xl p-4 md:p-8">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-pink-100 bg-gradient-to-r from-pink-50 to-white p-5 md:p-7">
        <div>
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Mô phỏng chuyển tiền</h1>
        <p className="mt-2 text-sm text-slate-600">Chọn tình huống để xem cảnh báo dành cho người chuyển tiền và căn cứ của chuyên viên Risk Ops.</p>
        <p className="mt-1 text-xs text-slate-600">Trợ lý AI · An ninh mạng · Chống lừa đảo</p>
        </div>
        <div className="flex flex-col items-start gap-2">
          <Link href="/risk-ops" className="rounded-full bg-momo px-5 py-3 text-sm font-semibold text-white hover:bg-momo-dark">So sánh hồ sơ W101 và W201 →</Link>
          <Link href="/checkout" className="px-2 text-sm font-semibold text-momo">Mở lệnh chờ lúc 11:25 từ Risk Ops →</Link>
        </div>
      </header>
      {/* Top Scenario Presets & Benchmark Launch Button */}
      <TopScenarioBar
        activeScenarioId={currentPreset.id}
        onSelectScenario={onSelect}
        onOpenBenchmark={() => setIsBenchmarkOpen(true)}
      />

      {/* Main Dual-Pane Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[400px_1fr] gap-6 items-start">
        {/* Left Pane: Customer View (Mobile Phone Simulator) */}
        <div>
          <div className="mb-2 flex items-center justify-between px-2">
            <span className="text-sm font-semibold text-slate-700">
              Người chuyển tiền
            </span>
            
          </div>
          <MobilePhoneFrame>
            <TransactionDetails payload={currentPreset.payload} />
            {order === null ? <p>Đang mở lệnh mô phỏng…</p> : order.phase === "held" ? (
              <section className="space-y-3 rounded-xl border border-rose-300 bg-rose-50 p-4">
                <h2 className="font-bold">{remaining ? "Đang tạm hoãn · Tiền chưa chuyển" : "Đã hết thời gian tạm hoãn · Tiền chưa chuyển"}</h2>
                <p className="text-sm">{order.reason}</p>
                {remaining > 0 && <p className="text-sm">Thời gian còn lại <strong className="tabular-nums">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}</strong>. Bạn có thể liên hệ người tin cậy để kiểm tra.</p>}
                <button disabled={remaining > 0} onClick={proceed} className="w-full rounded-xl bg-momo p-3 text-sm font-semibold text-white disabled:bg-slate-500">
                  {remaining ? "Chuyển tiền đang tạm hoãn" : "Xác nhận lại sau thời gian tạm hoãn"}
                </button>
                <button onClick={() => saveOrder({ phase: "cancelled" })} className="w-full rounded-xl border p-2 text-sm">Hủy lệnh mô phỏng</button>
              </section>
            ) : order.phase === "ready" ? (
              <CognitiveShieldWidget
                key={JSON.stringify(inquiry?.options)}
                evaluation={assessment}
                inquiry={assessment.level >= 2 ? inquiry : null}
                onHoldTriggered={() => beginHold("Người gửi đã yêu cầu tạm hoãn 15 phút.")}
                onProceedAnyway={proceed}
                onAnswerSelected={selectAnswer}
              />
            ) : (
              <section className="space-y-3 rounded-xl border p-4">
                <p role="status">{order.phase === "confirmed" ? "Đã xác nhận giao dịch mô phỏng." : "Đã hủy giao dịch mô phỏng."}</p>
                <button onClick={() => { setAnswered(null); saveOrder({ phase: "ready" }); }} className="text-sm font-semibold text-momo">Bắt đầu lượt mô phỏng mới</button>
              </section>
            )}
          </MobilePhoneFrame>
        </div>

        {/* Right Pane: Fintech Workspace (Risk Operations AI Copilot) */}
        <div>
          <div className="mb-2 flex items-center justify-between px-2">
            <span className="text-sm font-semibold text-slate-700">
              Chuyên viên Risk Ops
            </span>
            
          </div>
          <RiskOpsConsole
            evaluation={evaluation}
            initialPolicyCode={policyCode}
            onPolicyApplied={handlePolicyApplied}
          />
        </div>
      </div>

      {/* Benchmark Comparative Modal */}
      <BenchmarkModal
        isOpen={isBenchmarkOpen}
        onClose={() => setIsBenchmarkOpen(false)}
      />
    </main>
  );
}

