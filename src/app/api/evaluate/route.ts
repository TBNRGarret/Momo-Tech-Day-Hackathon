import { NextRequest } from "next/server";
import { AIProvider } from "@/lib/ai";
import { handleStudioRoute } from "@/lib/ai/hybrid-route";
import { parseTransactionPayload } from "@/lib/ai/schemas";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
export const preferredRegion = "iad1";

export function POST(req: NextRequest) {
  return handleStudioRoute(req, {
    route: "/api/evaluate",
    parse: parseTransactionPayload,
    invalidMessage: "Payload không hợp lệ.",
    failureMessage: "Lỗi xử lý đánh giá rủi ro.",
    forwardBody: (payload) => payload,
    run: async (payload, options) => ({ ...(await AIProvider.evaluateCoercionRisk(payload, options)) }),
  });
}
