export type InterventionLevel = 0 | 1 | 2 | 3;

export interface TransactionPayload {
  recipientName: string;
  recipientPhone: string;
  bankName: string;
  accountAgeDays: number;
  amount: number;
  memo: string;
  transferHistoryCount: number;
  category?: string;
}

/** Which engine produced an AI result. Shown to the analyst; never contains secrets. */
export interface AIEngineInfo {
  provider: "bedrock" | "heuristic";
  modelId?: string;
  latencyMs?: number;
  cached?: boolean;
  /** Why the heuristic answered instead of Bedrock (see FallbackReason). */
  fallbackReason?: string;
  /** Level the model recommended independently, when it differs from the policy level. */
  recommendedLevel?: InterventionLevel;
  /** Set by the Vercel front when the result came from the EC2 AI host. */
  via?: "ec2";
  /** Outcome of the guarded AI-escalation layer (signal names only, never quoted text). */
  escalation?: EscalationInfo;
  /** The Socratic question is a precaution raised by the AI layer, not a rule-engine finding. */
  precautionary?: boolean;
}

export interface EscalationInfo {
  ruleLevel: InterventionLevel;
  finalLevel: InterventionLevel;
  escalated: boolean;
  reason: string;
  signals: string[];
}

export interface CoercionEvaluation {
  score: number; // 0 - 100
  level: InterventionLevel;
  scoreLabel: string;
  scoreClass: "danger" | "warning" | "success";
  levelName: string;
  frictionSeconds: number;
  reasoningSteps: string[];
  traceId: string;
  engine?: AIEngineInfo;
}

export interface SocraticOption {
  id: string;
  label: string;
  isCoercedAnswer: boolean;
  tag: string;
}

export interface SocraticInquiry {
  heading: string;
  description: string;
  question: string;
  options: SocraticOption[];
  educationalTip: string;
}

export interface CompiledPolicy {
  id: string;
  naturalText: string;
  ruleCode: string;
  compiledAt: string;
  isActive: boolean;
}

export interface ScenarioPreset {
  id: string;
  title: string;
  badgeLabel: string;
  badgeColor: string;
  payload: TransactionPayload;
  defaultEvaluation: CoercionEvaluation;
  defaultSocratic: SocraticInquiry | null;
  defaultCompiledPolicy: string;
}

export interface BenchmarkMetrics {
  totalScenarios: number;
  scamScenariosCount: number;
  cleanScenariosCount: number;
  baselineA: {
    name: string;
    warningIgnoredRate: number; // %
    scamLossPreventionRate: number; // %
    cleanFrictionRate: number; // %
    avgDecisionTimeSec: number;
  };
  baselineB: {
    name: string;
    warningIgnoredRate: number; // %
    scamLossPreventionRate: number; // %
    cleanFrictionRate: number; // % (False Escalation)
    avgDecisionTimeSec: number;
  };
  systemC: {
    name: string;
    warningIgnoredRate: number; // % (Much lower due to active Socratic challenge)
    scamLossPreventionRate: number; // %
    cleanFrictionRate: number; // % (Zero on normal transactions)
    avgDecisionTimeSec: number;
  };
}
