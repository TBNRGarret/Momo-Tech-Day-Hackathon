import { NextRequest, NextResponse } from "next/server";
import { AIProvider } from "@/lib/ai";

export async function POST(req: NextRequest) {
  try {
    const { naturalText } = await req.json();

    if (!naturalText || typeof naturalText !== "string") {
      return NextResponse.json({ error: "Cần cung cấp nội dung chỉ thị chính sách." }, { status: 400 });
    }

    const compiledCode = await AIProvider.compileNaturalLanguagePolicy(naturalText);
    return NextResponse.json({
      compiledCode,
      compiledAt: new Date().toISOString(),
      status: "active",
    });
  } catch (error: any) {
    console.error("API /api/policy error:", error);
    return NextResponse.json({ error: error.message || "Lỗi biên dịch policy." }, { status: 500 });
  }
}
