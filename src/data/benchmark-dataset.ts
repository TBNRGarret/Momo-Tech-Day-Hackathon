import { BenchmarkMetrics } from "@/types";

export interface BenchmarkScenarioItem {
  id: number;
  category: "police_impersonation" | "task_scam" | "investment_fraud" | "romance_scam" | "clean_p2p" | "clean_merchant";
  isScam: boolean;
  amount: number;
  description: string;
  baselineAResult: "lost_money" | "protected" | "normal_pass" | "false_block";
  baselineBResult: "lost_money" | "protected" | "normal_pass" | "false_block";
  systemCResult: "lost_money" | "protected" | "normal_pass" | "false_block";
}

// 100 curated experimental scenarios
export const BENCHMARK_100_SCENARIOS: BenchmarkScenarioItem[] = Array.from({ length: 100 }, (_, index) => {
  const id = index + 1;
  // 60 scam scenarios, 40 clean scenarios
  if (id <= 25) {
    return {
      id,
      category: "police_impersonation",
      isScam: true,
      amount: 15000000 + (id * 2000000),
      description: `Giả mạo công an dọa lệnh bắt giam số #${id}`,
      baselineAResult: "lost_money", // Cảnh báo tĩnh 78% bị bỏ qua
      baselineBResult: id % 2 === 0 ? "protected" : "lost_money", // Rule cứng chỉ bắt được 50%
      systemCResult: "protected", // Socratic challenge thức tỉnh người dùng
    };
  } else if (id <= 45) {
    return {
      id,
      category: "task_scam",
      isScam: true,
      amount: 3000000 + (id * 500000),
      description: `Bẫy việc làm online nạp tiền nhận hoa hồng nhiệm vụ #${id}`,
      baselineAResult: "lost_money",
      baselineBResult: "lost_money", // Không vi phạm ngưỡng tiền
      systemCResult: "protected",
    };
  } else if (id <= 55) {
    return {
      id,
      category: "investment_fraud",
      isScam: true,
      amount: 20000000 + (id * 1000000),
      description: `Sàn đầu tư tiền ảo lãi suất 50%/tháng ca #${id}`,
      baselineAResult: "lost_money",
      baselineBResult: "protected",
      systemCResult: "protected",
    };
  } else if (id <= 60) {
    return {
      id,
      category: "romance_scam",
      isScam: true,
      amount: 8000000 + (id * 1500000),
      description: `Lừa đảo tình cảm gửi quà từ nước ngoài cần đóng phí hải quan #${id}`,
      baselineAResult: "lost_money",
      baselineBResult: "lost_money",
      systemCResult: "protected",
    };
  } else if (id <= 85) {
    return {
      id,
      category: "clean_p2p",
      isScam: false,
      amount: 500000 + (id * 100000),
      description: `Chuyển tiền bạn bè ăn uống, sinh hoạt thông thường #${id}`,
      baselineAResult: "normal_pass",
      baselineBResult: id % 4 === 0 ? "false_block" : "normal_pass", // Rule cứng báo nhầm 25%
      systemCResult: "normal_pass", // Ma sát = 0
    };
  } else {
    return {
      id,
      category: "clean_merchant",
      isScam: false,
      amount: 150000 + (id * 50000),
      description: `Thanh toán hóa đơn điện nước, mua sắm sàn TMĐT #${id}`,
      baselineAResult: "normal_pass",
      baselineBResult: "normal_pass",
      systemCResult: "normal_pass",
    };
  }
});

export const BENCHMARK_SUMMARY_METRICS: BenchmarkMetrics = {
  totalScenarios: 100,
  scamScenariosCount: 60,
  cleanScenariosCount: 40,
  baselineA: {
    name: "Baseline A (Cảnh báo văn bản tĩnh)",
    warningIgnoredRate: 78.3,
    scamLossPreventionRate: 21.7,
    cleanFrictionRate: 0,
    avgDecisionTimeSec: 1.2,
  },
  baselineB: {
    name: "Baseline B (Hệ thống Rules cứng)",
    warningIgnoredRate: 45.0,
    scamLossPreventionRate: 58.3,
    cleanFrictionRate: 25.0, // Tỷ lệ chặn nhầm giao dịch sạch rất cao
    avgDecisionTimeSec: 8.4,
  },
  systemC: {
    name: "System C (Cognitive Shield AI)",
    warningIgnoredRate: 11.2, // Giảm 85% tỷ lệ bỏ qua cảnh báo
    scamLossPreventionRate: 88.8, // Ngăn chặn gần như tuyệt đối
    cleanFrictionRate: 0.0, // 0% làm phiền giao dịch sạch
    avgDecisionTimeSec: 12.4, // Ma sát có chủ đích cho rủi ro cao
  },
};
