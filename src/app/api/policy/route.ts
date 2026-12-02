import { NextRequest } from "next/server";
import { AIProvider } from "@/lib/ai";
import { handleStudioRoute } from "@/lib/ai/hybrid-route";
import { parsePolicyText } from "@/lib/ai/schemas";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
export const preferredRegion = "iad1";

export function POST(req: NextRequest) {
  return handleStudioRoute(req, {
    route: "/api/policy",
    parse: parsePolicyText,
    invalidMessage: "Cần chỉ thị chính sách từ 3 đến 300 ký tự.",
    failureMessage: "Lỗi biên dịch policy.",
    forwardBody: (naturalText) => ({ naturalText }),
    run: async (naturalText, options) => {
      const { compiledCode, ast, engine, rejected } = await AIProvider.compileNaturalLanguagePolicy(naturalText, options);
      // A compiled rule is only a proposal for analyst review; it never changes the active policy.
      return {
        compiledCode, ast, engine, compiledAt: new Date().toISOString(),
        status: rejected ? "rejected" : "proposal", requiresReview: true,
      };
    },
  });
}
