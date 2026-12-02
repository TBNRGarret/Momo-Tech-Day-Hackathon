import { NextResponse } from "next/server";
import { investigationProvider } from "@/lib/ai/investigation-provider";
import { caseDirectory, getCaseSnapshot } from "@/lib/risk-ops/cases";
import { investigate } from "@/lib/risk-ops/investigate";
import { checkCopilotLimit } from "@/lib/risk-ops/copilot-limit";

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
  try {
    const { allowed, retryAfter } = await checkCopilotLimit(request.headers);
    if (!allowed) return NextResponse.json({ error: "Đã đạt giới hạn câu hỏi Copilot." }, {
      status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Tạm thời chưa kiểm tra được hạn mức Copilot." }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }
  const snapshot = getCaseSnapshot(body.caseId, body.asOf, body.hiddenEvidenceIds, body.variant);
  return NextResponse.json(await investigate(snapshot, body.question.trim(), investigationProvider()), {
    headers: { "Cache-Control": "no-store" },
  });
}
