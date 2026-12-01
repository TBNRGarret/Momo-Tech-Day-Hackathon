import { NextRequest, NextResponse } from "next/server";
import { AIProvider } from "@/lib/ai";
import { TransactionPayload } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const payload = (await req.json()) as TransactionPayload;

    if (!payload || !payload.recipientName) {
      return NextResponse.json({ error: "Payload không hợp lệ." }, { status: 400 });
    }

    const evaluation = await AIProvider.evaluateCoercionRisk(payload);
    return NextResponse.json(evaluation);
  } catch (error: any) {
    console.error("API /api/evaluate error:", error);
    return NextResponse.json({ error: error.message || "Lỗi xử lý đánh giá rủi ro." }, { status: 500 });
  }
}
