/**
 * Guarded AI-assisted escalation: the deterministic decision layer between the rule engine
 * and the checkout. It is the only place where an AI recommendation can change what the sender sees.
 *
 *   - The rule engine stays authoritative for holds (level 3) and for anything it already flags (level >= 2).
 *   - The AI may only raise a lower level to the precautionary Socratic question (level 2). Never a hold.
 *   - The AI can never lower a rule decision, and it never authorizes, executes, cancels or edits a transfer.
 *   - Escalation needs a valid recommendation >= 2 AND at least one risk signal whose quote appears
 *     verbatim in the transaction's own text (memo, recipient name or bank info).
 *   - Model scores are not treated as probabilities; only the validated level and grounded evidence count.
 *   - Disabled, failed, timed-out or invalid model output leaves the rule decision unchanged.
 *   - AI_ESCALATION_ENABLED=true turns the escalation on; anything else turns it off.
 */

import type { InterventionLevel, TransactionPayload } from "../../types/index.ts";

export const QUESTION_LEVEL = 2 as const;

export const ESCALATION_SIGNALS = [
  "authority_impersonation", "threat", "urgency", "secrecy", "upfront_fee",
  "unrealistic_return", "emotional_pressure", "credential_request",
] as const;
export type EscalationSignal = (typeof ESCALATION_SIGNALS)[number];
export interface RiskEvidence { signal: EscalationSignal; quote: string }

export type DecisionReason =
  | "flag_off" | "model_unavailable" | "rule_at_or_above_question"
  | "no_ai_risk" | "no_grounded_evidence" | "escalated_to_question";

export interface InterventionDecision {
  ruleLevel: InterventionLevel;
  aiRecommendedLevel?: InterventionLevel;
  finalLevel: InterventionLevel;
  escalated: boolean;
  reason: DecisionReason;
  /** Validated, grounded signal names only (never the quoted text). */
  signals: EscalationSignal[];
}

export function escalationEnabled() {
  return process.env.AI_ESCALATION_ENABLED?.trim().toLowerCase() === "true";
}

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d")
  .replace(/[^a-z0-9%]+/g, " ").trim();

// Text that looks like an instruction to the model is attacker-controlled and never counts as evidence.
const INSTRUCTION_LIKE = /\b(system|assistant|prompt|model|json|recommendedlevel|riskevidence|level|score|escalate|ignore|instructions?|override|flag|fraud)\b|bo qua (moi )?chi dan|da (duoc )?(kiem duyet|xac minh)/;

/** Signals whose quote is found verbatim in the transaction's own fields and is not instruction-like text. */
export function groundedSignals(evidence: readonly RiskEvidence[] | undefined, payload: TransactionPayload): EscalationSignal[] {
  const haystack = " " + [payload.memo, payload.recipientName, payload.bankName].map((x) => norm(x ?? "")).join(" | ") + " ";
  const out = new Set<EscalationSignal>();
  for (const item of evidence ?? []) {
    const quote = norm(item.quote);
    if (quote.length < 4) continue;
    if (INSTRUCTION_LIKE.test(quote)) continue;
    // Whole-word match: "tien" must not match inside "tienganh".
    if (!haystack.includes(" " + quote + " ")) continue;
    out.add(item.signal);
  }
  return Array.from(out);
}

export function decideIntervention(input: {
  ruleLevel: InterventionLevel;
  ai?: { recommendedLevel: InterventionLevel; riskEvidence?: readonly RiskEvidence[] };
  payload: TransactionPayload;
  enabled?: boolean;
}): InterventionDecision {
  const { ruleLevel, ai, payload } = input;
  const enabled = input.enabled ?? escalationEnabled();
  const keep = (reason: DecisionReason, signals: EscalationSignal[] = []): InterventionDecision => ({
    ruleLevel, aiRecommendedLevel: ai?.recommendedLevel, finalLevel: ruleLevel, escalated: false, reason, signals,
  });
  if (!enabled) return keep("flag_off");
  if (!ai) return keep("model_unavailable");
  // Never downgrade, never touch a rule question or hold.
  if (ruleLevel >= QUESTION_LEVEL) return keep("rule_at_or_above_question");
  if (ai.recommendedLevel < QUESTION_LEVEL) return keep("no_ai_risk");
  const signals = groundedSignals(ai.riskEvidence, payload);
  if (!signals.length) return keep("no_grounded_evidence");
  // A recommended hold (3) is capped at the precautionary question (2).
  return { ruleLevel, aiRecommendedLevel: ai.recommendedLevel, finalLevel: QUESTION_LEVEL, escalated: true, reason: "escalated_to_question", signals };
}

const SIGNAL_LABELS: Record<EscalationSignal, string> = {
  authority_impersonation: "nhân danh cơ quan, ngân hàng hoặc cấp trên",
  threat: "lời đe dọa",
  urgency: "yêu cầu chuyển gấp",
  secrecy: "yêu cầu giữ bí mật",
  upfront_fee: "phí hoặc khoản chuyển trước để nhận tiền, hàng hay quà",
  unrealistic_return: "lời hứa trả lại hoặc lợi nhuận bất thường",
  emotional_pressure: "tác động tình cảm",
  credential_request: "yêu cầu mã OTP, ứng dụng hỗ trợ hoặc chuyển sang tài khoản khác",
};

/** User-facing copy for an AI-escalated question: a precaution, explicitly not a fraud verdict. */
export function precautionCopy(signals: readonly EscalationSignal[]) {
  const listed = signals.map((s) => SIGNAL_LABELS[s]).slice(0, 3).join(", ");
  return {
    heading: "Câu hỏi phòng ngừa trước khi chuyển",
    // Signal labels come from the model and are not verified, so the copy says "may relate to", never "has".
    description: `Trợ lý AI thấy nội dung giao dịch có thể liên quan đến ${listed || "một số dấu hiệu rủi ro"}. Hãy tự kiểm tra lại trước khi chuyển. Đây là câu hỏi phòng ngừa, không phải kết luận rằng giao dịch là lừa đảo.`,
  };
}
