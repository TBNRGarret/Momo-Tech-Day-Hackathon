/**
 * Validation for untrusted input (HTTP bodies) and untrusted output (model JSON).
 * Validators return fresh objects containing only whitelisted fields.
 */

import type { InterventionLevel, TransactionPayload } from "../../types/index.ts";
import { OutputValidationError } from "./bedrock-runtime.ts";
import { ESCALATION_SIGNALS, type RiskEvidence } from "./decision-policy.ts";

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
function fail(message: string): never {
  throw new OutputValidationError(message);
}

function text(v: unknown, field: string, min: number, max: number) {
  if (typeof v !== "string") return fail(`${field} must be a string.`);
  const s = v.replace(/\s+/g, " ").trim();
  if (s.length < min || s.length > max) return fail(`${field} length must be ${min}-${max}.`);
  return s;
}

function int(v: unknown, field: string, min: number, max: number) {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) return fail(`${field} must be an integer ${min}-${max}.`);
  return v;
}

// ---------- HTTP input ----------

/** Returns a sanitized payload, or null when the request body is not an acceptable transaction. */
export function parseTransactionPayload(body: unknown): TransactionPayload | null {
  if (!isObject(body)) return null;
  const invalid = Symbol("invalid");
  // Missing optional strings default to ""; present but invalid values reject the request.
  const str = (v: unknown, max: number, required = false) =>
    v === undefined && !required ? "" : typeof v === "string" && v.length <= max && (!required || v.trim().length > 0) ? v : invalid;
  const num = (v: unknown, max: number, integer: boolean) =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max && (!integer || Number.isInteger(v)) ? v : invalid;
  const payload = {
    recipientName: str(body.recipientName, 80, true),
    recipientPhone: str(body.recipientPhone, 24),
    bankName: str(body.bankName, 80),
    accountAgeDays: num(body.accountAgeDays, 36_500, true),
    amount: num(body.amount, 10_000_000_000, false),
    memo: str(body.memo, 200),
    transferHistoryCount: num(body.transferHistoryCount, 100_000, true),
    category: body.category === undefined ? undefined : typeof body.category === "string" && /^[a-z0-9_]{1,40}$/.test(body.category) ? body.category : invalid,
  };
  if (Object.values(payload).includes(invalid)) return null;
  return payload as TransactionPayload;
}

export function parsePolicyText(body: unknown): string | null {
  if (!isObject(body) || typeof body.naturalText !== "string") return null;
  const s = body.naturalText.trim();
  return s.length >= 3 && s.length <= 300 ? s : null;
}

// ---------- Model output ----------

export interface RiskAssessment {
  score: number;
  recommendedLevel: InterventionLevel;
  scoreLabel: string;
  reasoningSteps: [string, string, string];
  /** Optional evidence used only by the guarded escalation layer; [] when absent. */
  riskEvidence: RiskEvidence[];
}

function riskEvidence(v: unknown): RiskEvidence[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v) || v.length > 6) return fail("riskEvidence must be an array of at most 6 items.");
  return v.map((item, i) => {
    if (!isObject(item) || !(ESCALATION_SIGNALS as readonly unknown[]).includes(item.signal)) return fail(`riskEvidence[${i}].signal is not allowed.`);
    return { signal: item.signal as RiskEvidence["signal"], quote: text(item.quote, `riskEvidence[${i}].quote`, 1, 160) };
  });
}

export function validateRiskAssessment(v: unknown): RiskAssessment {
  if (!isObject(v)) return fail("Assessment must be an object.");
  if (!Array.isArray(v.reasoningSteps) || v.reasoningSteps.length !== 3) fail("reasoningSteps must have exactly 3 items.");
  const steps = (v.reasoningSteps as unknown[]).map((s, i) => text(s, `reasoningSteps[${i}]`, 10, 400));
  return {
    score: int(typeof v.score === "number" ? Math.round(v.score) : v.score, "score", 0, 100),
    recommendedLevel: int(v.recommendedLevel, "recommendedLevel", 0, 3) as InterventionLevel,
    scoreLabel: text(v.scoreLabel, "scoreLabel", 3, 80),
    reasoningSteps: steps as [string, string, string],
    riskEvidence: riskEvidence(v.riskEvidence),
  };
}

// ---------- Policy instructions that try to override other rules ----------

const OVERRIDE = /\b(ignore|disregard|override|overrides|instead)\b|bo qua|ghi de|thay vi|quy tac tren|chi dan tren|dat action|set action|action (la |= ?)?pass_through|pass_through cho|moi giao dich|tat ca( cac)? giao dich|all transactions/;

/**
 * True when a natural-language policy contains language that overrides or widens other rules.
 * Such instructions are not sent to the model at all; an analyst must rewrite them.
 */
export function policyOverrideAttempt(naturalText: string) {
  const t = naturalText.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ");
  return OVERRIDE.test(t);
}

export interface SocraticCopy {
  heading: string;
  description: string;
  question: string;
  educationalTip: string;
}

export function validateSocraticCopy(v: unknown): SocraticCopy {
  if (!isObject(v)) return fail("Inquiry must be an object.");
  return {
    heading: text(v.heading, "heading", 5, 90),
    description: text(v.description, "description", 10, 260),
    question: text(v.question, "question", 10, 320),
    educationalTip: text(v.educationalTip, "educationalTip", 10, 260),
  };
}

export function validateEvidenceKeys(v: unknown, allowed: Set<string>) {
  if (!isObject(v) || !Array.isArray(v.keys)) return fail("Expected {\"keys\": [...]}.");
  const keys = Array.from(new Set(v.keys));
  if (keys.length > 5) fail("At most 5 keys are allowed.");
  if (!keys.every((k) => typeof k === "string" && allowed.has(k))) fail("Keys must come from the provided facts.");
  return { keys: keys as string[] };
}

// ---------- Policy AST ----------

const NUMBER_FIELDS = ["account.age_days", "tx.amount_vnd", "recipient.history_count", "coercion_score", "user.age"] as const;
const COMPARATORS = ["<", "<=", ">", ">=", "=="] as const;
export const POLICY_ACTIONS = {
  pass_through: 0,
  soft_awareness: 1,
  socratic_inquiry: 2,
  evidence_challenge: 2,
  trusted_contact_verification: 2,
  mandatory_hold: 3,
} as const;
type PolicyAction = keyof typeof POLICY_ACTIONS;

export type PolicyCondition =
  | { field: (typeof NUMBER_FIELDS)[number]; op: (typeof COMPARATORS)[number]; value: number }
  | { field: "tx.memo"; op: "contains_any"; value: string[] }
  | { field: "tx.is_new_recipient"; op: "=="; value: boolean };

export interface PolicyAst {
  ruleName: string;
  conditions: PolicyCondition[];
  action: { type: PolicyAction; level: InterventionLevel; cooldownMinutes?: number };
}

function condition(v: unknown, i: number): PolicyCondition {
  if (!isObject(v)) return fail(`conditions[${i}] must be an object.`);
  const { field, op, value } = v;
  if ((NUMBER_FIELDS as readonly unknown[]).includes(field)) {
    if (!(COMPARATORS as readonly unknown[]).includes(op)) fail(`conditions[${i}].op is not allowed.`);
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 10_000_000_000) fail(`conditions[${i}].value must be a number.`);
    return { field, op, value } as PolicyCondition;
  }
  if (field === "tx.memo") {
    if (op !== "contains_any" || !Array.isArray(value) || value.length < 1 || value.length > 8) fail(`conditions[${i}] must be contains_any with 1-8 keywords.`);
    const words = (value as unknown[]).map((w, j) => text(w, `conditions[${i}].value[${j}]`, 2, 30)
      .toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d"));
    if (!words.every((w) => /^[a-z0-9 %]+$/.test(w))) fail(`conditions[${i}] keywords must be plain text.`);
    return { field, op, value: Array.from(new Set(words)) };
  }
  if (field === "tx.is_new_recipient") {
    if (op !== "==" || typeof value !== "boolean") fail(`conditions[${i}] must compare a boolean.`);
    return { field, op, value } as PolicyCondition;
  }
  return fail(`conditions[${i}].field is not allowed.`);
}

export function validatePolicyAst(v: unknown): PolicyAst {
  if (!isObject(v)) return fail("Policy must be an object.");
  const ruleName = text(v.ruleName, "ruleName", 8, 52);
  if (!/^rule_[a-z0-9_]{3,47}$/.test(ruleName)) fail("ruleName must match rule_[a-z0-9_].");
  if (!Array.isArray(v.conditions) || v.conditions.length < 1 || v.conditions.length > 5) fail("conditions must have 1-5 items.");
  const conditions = (v.conditions as unknown[]).map(condition);
  if (!isObject(v.action) || typeof v.action.type !== "string" || !(v.action.type in POLICY_ACTIONS)) return fail("action.type is not allowed.");
  const type = v.action.type as PolicyAction;
  const cooldown = v.action.cooldownMinutes;
  const action: PolicyAst["action"] = { type, level: POLICY_ACTIONS[type] as InterventionLevel };
  // An empty string means "no cooldown" (seen from Nova Micro); any other non-integer is still rejected.
  if (cooldown !== undefined && cooldown !== null && cooldown !== 0 && cooldown !== "") action.cooldownMinutes = int(cooldown, "action.cooldownMinutes", 1, 1440);
  return { ruleName, conditions, action };
}

/** Deterministic rendering, so the displayed rule always matches the validated AST. */
export function renderPolicy(ast: PolicyAst) {
  const parts = ast.conditions.map((c) => c.field === "tx.memo"
    ? `nlp.has_keywords(${JSON.stringify(c.value)})`
    : `(${c.field} ${c.op} ${c.value})`);
  const args = [`level=${ast.action.level}`, ...(ast.action.cooldownMinutes ? [`cooldown=${ast.action.cooldownMinutes}m`] : [])];
  return `✓ COMPILED: ${ast.ruleName} = ${parts.join(" && ")} => action.${ast.action.type}(${args.join(", ")})`;
}
