import type { AIEngineInfo } from "../../types/index.ts";

/** Human-readable name for a Bedrock model or inference-profile ID. Client-safe (no SDK imports). */
export function modelLabel(modelId?: string) {
  if (!modelId) return "Amazon Bedrock";
  const nova = modelId.match(/amazon\.nova-(2-)?(micro|lite|pro|premier)/);
  if (nova) return "Amazon Nova " + (nova[1] ? "2 " : "") + nova[2][0].toUpperCase() + nova[2].slice(1);
  return modelId;
}

const FALLBACK_LABELS: Record<string, string> = {
  disabled: "chưa bật Bedrock trên máy chủ",
  rate_limited: "đã đạt hạn mức gọi AI, dùng bộ luật",
  budget: "đã dùng hết ngân sách token",
  busy: "Bedrock đang bận, dùng bộ luật",
  upstream: "máy chủ AI (EC2) chưa phản hồi",
  circuit_open: "Bedrock tạm ngắt sau lỗi xác thực",
  timeout: "Bedrock quá thời gian phản hồi",
  auth: "chưa xác thực được IAM với Bedrock",
  throttled: "Bedrock đang giới hạn tần suất",
  invalid_output: "kết quả model không đạt kiểm tra",
  error: "lỗi khi gọi Bedrock",
};

export function engineLabel(engine?: AIEngineInfo) {
  if (!engine) return "Kết quả đặt sẵn của kịch bản";
  if (engine.provider === "bedrock") {
    const timing = engine.cached ? "bộ nhớ đệm" : engine.latencyMs !== undefined ? (engine.latencyMs / 1000).toFixed(1).replace(".", ",") + " s" : "";
    return [modelLabel(engine.modelId), timing].filter(Boolean).join(" · ");
  }
  return "Bộ luật cục bộ" + (engine.fallbackReason ? " · " + (FALLBACK_LABELS[engine.fallbackReason] ?? engine.fallbackReason) : "");
}
