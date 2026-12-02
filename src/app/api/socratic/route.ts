import { NextRequest } from "next/server";
import { AIProvider } from "@/lib/ai";
import { handleStudioRoute } from "@/lib/ai/hybrid-route";
import { parseTransactionPayload } from "@/lib/ai/schemas";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
export const preferredRegion = "iad1";

export function POST(req: NextRequest) {
  return handleStudioRoute(req, {
    route: "/api/socratic",
    // The intervention level is recomputed on the server; a client-supplied evaluation is ignored.
    parse: (body) => parseTransactionPayload((body as { payload?: unknown } | null)?.payload),
    invalidMessage: "Thiếu hoặc sai thông tin giao dịch.",
    failureMessage: "Lỗi tạo câu hỏi Socratic.",
    forwardBody: (payload) => ({ payload }),
    run: async (payload, options) => ({ ...(await AIProvider.generateSocraticInquiry(payload, options)) }),
  });
}
