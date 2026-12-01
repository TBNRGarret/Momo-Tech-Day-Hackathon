import { NextResponse } from "next/server";
import { investigationProvider } from "@/lib/ai/investigation-provider";
import { caseDirectory, getCaseSnapshot } from "@/lib/risk-ops/cases";
import { investigate } from "@/lib/risk-ops/investigate";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!caseDirectory.some((item) => item.id === body?.caseId)
    || (body.variant !== undefined && body.variant !== "fixed" && body.variant !== "varied")
    || typeof body.asOf !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(Z|[+-]\d\d:\d\d)$/.test(body.asOf)
    || !Number.isFinite(Date.parse(body.asOf))
    || typeof body.question !== "string" || !body.question.trim() || body.question.length > 600
    || (body.hiddenEvidenceIds !== undefined && (!Array.isArray(body.hiddenEvidenceIds)
      || body.hiddenEvidenceIds.length > 200 || !body.hiddenEvidenceIds.every((id: unknown) => typeof id === "string" && id.length <= 100)))) {
    return NextResponse.json({ error: "Hồ sơ, mốc thời gian hoặc câu hỏi không hợp lệ." }, { status: 400 });
  }
  const snapshot = getCaseSnapshot(body.caseId, body.asOf, body.hiddenEvidenceIds, body.variant);
  return NextResponse.json(await investigate(snapshot, body.question.trim(), investigationProvider()), {
    headers: { "Cache-Control": "no-store" },
  });
}
