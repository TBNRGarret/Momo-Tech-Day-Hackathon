import { NextRequest, NextResponse } from "next/server";
import { AIProvider } from "@/lib/ai";
import { CoercionEvaluation, TransactionPayload } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const payload = body.payload as TransactionPayload;
    const evaluation = body.evaluation as CoercionEvaluation;

    if (!payload || !evaluation) {
      return NextResponse.json({ error: "Thiếu thông tin payload hoặc evaluation." }, { status: 400 });
    }

    const inquiry = await AIProvider.generateSocraticInquiry(payload, evaluation);
    return NextResponse.json({ inquiry });
  } catch (error: any) {
    console.error("API /api/socratic error:", error);
    return NextResponse.json({ error: error.message || "Lỗi tạo câu hỏi Socratic." }, { status: 500 });
  }
}
