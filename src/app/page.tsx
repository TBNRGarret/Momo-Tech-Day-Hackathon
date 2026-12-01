"use client";

import React, { useState } from "react";
import Link from "next/link";

import { PRESET_SCENARIOS } from "@/data/presets";
import { CoercionEvaluation, ScenarioPreset, SocraticInquiry, SocraticOption } from "@/types";
import { TopScenarioBar } from "@/components/studio/TopScenarioBar";
import { BenchmarkModal } from "@/components/studio/BenchmarkModal";
import { MobilePhoneFrame } from "@/components/checkout/MobilePhoneFrame";
import { TransactionDetails } from "@/components/checkout/TransactionDetails";
import { CognitiveShieldWidget } from "@/components/checkout/CognitiveShieldWidget";
import { RiskOpsConsole } from "@/components/ops/RiskOpsConsole";

export default function Home() {
  const [activeScenarioId, setActiveScenarioId] = useState<string>("police");
  const [currentPreset, setCurrentPreset] = useState<ScenarioPreset>(PRESET_SCENARIOS.police);
  const [evaluation, setEvaluation] = useState<CoercionEvaluation>(PRESET_SCENARIOS.police.defaultEvaluation);
  const [inquiry, setInquiry] = useState<SocraticInquiry | null>(PRESET_SCENARIOS.police.defaultSocratic);
  const [policyCode, setPolicyCode] = useState<string>(PRESET_SCENARIOS.police.defaultCompiledPolicy);
  const [isBenchmarkOpen, setIsBenchmarkOpen] = useState<boolean>(false);

  const handleSelectScenario = async (id: string) => {
    setActiveScenarioId(id);
    const preset = PRESET_SCENARIOS[id];
    if (!preset) return;

    setCurrentPreset(preset);
    setEvaluation(preset.defaultEvaluation);
    setInquiry(preset.defaultSocratic);
    setPolicyCode(preset.defaultCompiledPolicy);

    // Dynamic Live Call to API for Realtime Evaluation
    try {
      const evalRes = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preset.payload),
      });
      if (evalRes.ok) {
        const liveEval = await evalRes.json();
        setEvaluation(liveEval);

        if (liveEval.level >= 2) {
          const socraticRes = await fetch("/api/socratic", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ payload: preset.payload, evaluation: liveEval }),
          });
          if (socraticRes.ok) {
            const { inquiry: liveInquiry } = await socraticRes.json();
            if (liveInquiry) setInquiry(liveInquiry);
          }
        }
      }
    } catch (err) {
      console.warn("Live API call fallback to default preset values:", err);
    }
  };

  const handleHoldTriggered = () => {
    alert(
      "🛡️ ĐÃ KÍCH HOẠT BƯỚC BẢO VỆ AN TOÀN:\n\n• Giao dịch được bảo lưu 15 phút (Cooling-off period).\n• Bản mô phỏng ghi nhận yêu cầu xác minh với người tin cậy.\n• Bạn có thể hủy lệnh bất cứ lúc nào mà không sợ bị ép buộc tâm lý."
    );
  };

  const handleProceedAnyway = () => {
    if (
      confirm(
        "⚠️ CẢNH BÁO QUAN TRỌNG TRONG BẢN MÔ PHỎNG:\n\nTài khoản người nhận có dấu hiệu lừa đảo rất cao. Bạn có tuyệt đối chắc chắn muốn tiếp tục chuyển số tiền này và tự chịu hoàn toàn trách nhiệm?"
      )
    ) {
      alert("Giao dịch đã được ghi nhận vào diện Rủi ro cao theo yêu cầu của bạn.");
    }
  };

  const handleAnswerSelected = (option: SocraticOption) => {
    if (option.isCoercedAnswer) {
      setEvaluation((prev) => ({
        ...prev,
        score: Math.min(prev.score + 10, 99),
        level: 3,
        levelName: "Mandatory Hold (Level 3)",
        scoreLabel: "Khẩn cấp: Xác nhận bị hối thúc tâm lý",
        scoreClass: "danger",
        reasoningSteps: [
          ...prev.reasoningSteps,
          "Phản hồi từ người dùng: Xác nhận đang chịu áp lực gọi điện từ bên ngoài. AI tự động kích hoạt chế độ bảo vệ tối đa Level 3.",
        ],
      }));
    }
  };

  const handlePolicyApplied = (compiledRule: string) => {
    setPolicyCode(compiledRule);
    alert(
      "✓ CHÍNH SÁCH MỚI TRONG BẢN MÔ PHỎNG:\n\n" +
        compiledRule +
        "\n\nQuy tắc đã xuất hiện trong bảng chính sách mô phỏng."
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
        activeScenarioId={activeScenarioId}
        onSelectScenario={handleSelectScenario}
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
            <CognitiveShieldWidget
              evaluation={evaluation}
              inquiry={inquiry}
              onHoldTriggered={handleHoldTriggered}
              onProceedAnyway={handleProceedAnyway}
              onAnswerSelected={handleAnswerSelected}
            />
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

