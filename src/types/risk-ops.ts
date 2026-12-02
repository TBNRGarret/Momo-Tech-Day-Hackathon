export type CaseWalletId = "W101" | "W201";
export type AmountVariant = "fixed" | "varied";

export interface RiskOpsWallet {
  id: string;
  kind: "personal" | "merchant";
}

export interface RiskOpsTransaction {
  known_at?: string;
  id: string;
  occurredAt: string;
  fromWalletId: string;
  toWalletId: string;
  amountVnd: number;
  memo: string;
  paymentRequestId?: string;
}

export interface PaymentRequest {
  known_at?: string;
  id: string;
  availableAt: string;
  issuerWalletId: string;
  description: string;
  quantity: number;
  amountVnd: number;
}

export interface SenderReport {
  review?: { statement: string; category: "withdrawal_topup" | "duplicate" | "unclear" };
  known_at?: string;
  id: string;
  availableAt: string;
  reporterWalletId: string;
  transactionId: string;
  statement: string;
}

export interface RiskOpsCase {
  settlements?: SettlementEvidence[];
  id: string;
  walletId: CaseWalletId;
  transactions: RiskOpsTransaction[];
  paymentRequests: PaymentRequest[];
  reports: SenderReport[];
}

export interface SettlementEvidence {
  id: string;
  subject: string;
  destination: string;
  scope: "settlement";
  valid_from: string;
  known_at: string;
  source: string;
}

export interface PendingTransfer {
  id: string;
  status: "pending_confirmation";
  createdAt: string;
  fromWalletId: string;
  toWalletId: CaseWalletId;
  amountVnd: number;
  memo: string;
}

export interface InvestigationFinding {
  text: string;
  evidenceIds: string[];
}

export interface InvestigationAnswer {
  mode: "bedrock" | "openai" | "openrouter" | "local";
  requestedModel?: string;
  model?: string;
  fallbackDetail?: string;
  reason?: "local" | "unavailable";
  /** Set by the Vercel front when the answer came from the EC2 AI host. */
  via?: "ec2";
  findings: InvestigationFinding[];
  limitation: string;
}
