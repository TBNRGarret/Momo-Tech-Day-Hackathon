import { caseDirectory } from "./cases.ts";

export const INVALID_INVESTIGATE_MESSAGE = "Hồ sơ, mốc thời gian hoặc câu hỏi không hợp lệ.";

export interface InvestigateRequest {
  caseId: string;
  asOf: string;
  variant?: "fixed" | "varied";
  hiddenEvidenceIds?: string[];
  question: string;
}

/** Validates a POST /api/investigate body. Same rules on the Vercel front and on EC2. */
export function parseInvestigateBody(body: any): InvestigateRequest | null {
  if (!caseDirectory.some((item) => item.id === body?.caseId)
    || (body.variant !== undefined && body.variant !== "fixed" && body.variant !== "varied")
    || typeof body.asOf !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(Z|[+-]\d\d:\d\d)$/.test(body.asOf)
    || !Number.isFinite(Date.parse(body.asOf))
    || typeof body.question !== "string" || !body.question.trim() || body.question.length > 600
    || (body.hiddenEvidenceIds !== undefined && (!Array.isArray(body.hiddenEvidenceIds)
      || body.hiddenEvidenceIds.length > 200 || !body.hiddenEvidenceIds.every((id: unknown) => typeof id === "string" && id.length <= 100)))) {
    return null;
  }
  return {
    caseId: body.caseId, asOf: body.asOf, question: body.question,
    ...(body.variant !== undefined ? { variant: body.variant } : {}),
    ...(body.hiddenEvidenceIds !== undefined ? { hiddenEvidenceIds: body.hiddenEvidenceIds } : {}),
  };
}
