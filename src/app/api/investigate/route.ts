import { NextResponse } from "next/server";
import { logEvent } from "@/lib/ai/bedrock-runtime";
import { COPILOT_UPSTREAM_TIMEOUT_MS, aiRequestContext, forwardedHeaders } from "@/lib/ai/hybrid-route";
import { investigationProvider } from "@/lib/ai/investigation-provider";
import { forwardAI } from "@/lib/ai/upstream";
import { getCaseSnapshot } from "@/lib/risk-ops/cases";
import { investigate } from "@/lib/risk-ops/investigate";
import { checkCopilotLimit } from "@/lib/risk-ops/copilot-limit";
import { INVALID_INVESTIGATE_MESSAGE, parseInvestigateBody } from "@/lib/risk-ops/investigate-request";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
export const preferredRegion = "iad1";

const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const ctx = aiRequestContext(request.headers);
  if (ctx instanceof NextResponse) return ctx;
  const body = parseInvestigateBody(await request.json().catch(() => null));
  if (!body) return NextResponse.json({ error: INVALID_INVESTIGATE_MESSAGE }, { status: 400 });
  try {
    const { allowed, retryAfter } = await checkCopilotLimit(request.headers, ctx);
    if (!allowed) return NextResponse.json({ error: "Đã đạt giới hạn câu hỏi Copilot." }, {
      status: 429, headers: { "Retry-After": String(retryAfter), ...noStore },
    });
  } catch {
    return NextResponse.json({ error: "Tạm thời chưa kiểm tra được hạn mức Copilot." }, { status: 503, headers: noStore });
  }
  const snapshot = getCaseSnapshot(body.caseId, body.asOf, body.hiddenEvidenceIds, body.variant);
  const question = body.question.trim();

  if (ctx.upstream) {
    const result = await forwardAI(ctx.upstream, "/api/investigate", body, ctx.client, COPILOT_UPSTREAM_TIMEOUT_MS);
    if (result.ok && result.status >= 200 && result.status < 300) {
      return NextResponse.json({ ...result.json, via: "ec2" }, { headers: forwardedHeaders(result.requestId) });
    }
    if (result.ok && (result.status === 400 || result.status === 429)) {
      return NextResponse.json(result.json, {
        status: result.status, headers: { ...noStore, ...(result.retryAfter ? { "Retry-After": result.retryAfter } : {}) },
      });
    }
    const local = await investigate(snapshot, question, undefined);
    return NextResponse.json({ ...local, reason: "unavailable", fallbackDetail: "Máy chủ AI (EC2) chưa phản hồi." }, { headers: noStore });
  }

  const answer = await investigate(snapshot, question, investigationProvider());
  logEvent("api.request", {
    route: "/api/investigate", source: ctx.source, requestId: ctx.requestId, outcome: "ok", engine: answer.mode, reason: answer.reason,
  });
  return NextResponse.json(answer, { headers: noStore });
}
