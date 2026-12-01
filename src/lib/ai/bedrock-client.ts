/**
 * AWS BEDROCK AI ADAPTER
 * 
 * Module này kết nối trực tiếp với AWS Bedrock Runtime để gọi các mô hình
 * như Claude 3.5 Haiku, Claude 3.5 Sonnet hoặc Amazon Nova.
 * 
 * Để kích hoạt:
 * 1. Cấu hình biến môi trường trong file .env.local:
 *    AWS_REGION=us-east-1
 *    AWS_ACCESS_KEY_ID=...
 *    AWS_SECRET_ACCESS_KEY=...
 *    AWS_SESSION_TOKEN=... (nếu dùng tài khoản tạm thời từ AWS Event Engine/Kiro)
 *    BEDROCK_MODEL_ID=anthropic.claude-3-5-haiku-20241022-v1:0
 * 
 * 2. Đảm bảo Model Access trên AWS Bedrock Console đã ở trạng thái "Access granted".
 */

import { BedrockRuntimeClient, ConverseCommand, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import type { CoercionEvaluation, SocraticInquiry, TransactionPayload } from "@/types";
import type { IAIProvider } from "./types";

export class BedrockAIProvider implements IAIProvider {
  name = "AWS Bedrock (Claude 3.5 / Nova)";
  private client: BedrockRuntimeClient | null = null;
  private modelId: string;

  constructor() {
    const region = process.env.AWS_REGION || "us-east-1";
    this.modelId = process.env.BEDROCK_MODEL_ID || "anthropic.claude-3-5-haiku-20241022-v1:0";

    if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
      this.client = new BedrockRuntimeClient({
        region,
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
          sessionToken: process.env.AWS_SESSION_TOKEN,
        },
      });
    }
  }

  isAvailable(): boolean {
    return Boolean(this.client && process.env.AWS_ACCESS_KEY_ID);
  }

  async selectInvestigationEvidence(instructions: string, input: string, signal: AbortSignal) {
    if (!this.client) throw new Error("Chưa cấu hình Bedrock.");
    const result = await this.client.send(new ConverseCommand({
      modelId: this.modelId,
      system: [{ text: instructions }],
      messages: [{ role: "user", content: [{ text: input }] }],
      inferenceConfig: { maxTokens: 500 },
    }), { abortSignal: signal });
    return result.output?.message?.content?.map((block) => block.text ?? "").join("") ?? "";
  }

  /**
   * Gọi AWS Bedrock để đánh giá mức độ áp lực thao túng tâm lý
   */
  async evaluateCoercionRisk(payload: TransactionPayload): Promise<CoercionEvaluation> {
    if (!this.client) {
      throw new Error("AWS Bedrock Client chưa được cấu hình credentials.");
    }

    const prompt = `
Bạn là AI chuyên gia phân tích rủi ro an ninh mạng tài chính cho MoMo.
Hãy phân tích giao dịch sau xem người dùng có đang bị đe dọa hoặc thao túng tâm lý (Coercion) để chuyển tiền không:
- Người nhận: ${payload.recipientName}
- Tuổi tài khoản nhận: ${payload.accountAgeDays} ngày
- Số tiền: ${payload.amount.toLocaleString("vi-VN")} đ
- Lời nhắn: "${payload.memo}"
- Lịch sử giao dịch: ${payload.transferHistoryCount} lần

Trả về kết quả duy nhất định dạng JSON chuẩn:
{
  "score": <0-100>,
  "level": <0, 1, 2 hoặc 3>,
  "scoreLabel": "<Mô tả ngắn gọn mức rủi ro>",
  "scoreClass": "<danger | warning | success>",
  "levelName": "<Tên cấp độ can thiệp>",
  "frictionSeconds": <số giây tăng thêm>,
  "reasoningSteps": [
    "<Bước 1: Tín hiệu ngữ cảnh>",
    "<Bước 2: Phân tích rủi ro nhận thức>",
    "<Bước 3: Quyết định can thiệp thích ứng>"
  ]
}
`.trim();

    // Payload cho Claude Messages API trên Bedrock
    const requestBody = {
      anthropic_version: "bedrock-2023-05-31",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
    };

    const command = new InvokeModelCommand({
      modelId: this.modelId,
      contentType: "application/json",
      accept: "application/json",
      body: JSON.stringify(requestBody),
    });

    const response = await this.client.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    const contentText = responseBody.content?.[0]?.text || "{}";
    
    // Parse JSON từ response của Claude
    const jsonMatch = contentText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Không thể trích xuất JSON từ kết quả AWS Bedrock.");
    }

    const parsed = JSON.parse(jsonMatch[0]);
    return {
      score: parsed.score ?? 50,
      level: parsed.level ?? 2,
      scoreLabel: parsed.scoreLabel ?? "Đang phân tích",
      scoreClass: parsed.scoreClass ?? "warning",
      levelName: parsed.levelName ?? "Active Socratic",
      frictionSeconds: parsed.frictionSeconds ?? 10,
      reasoningSteps: parsed.reasoningSteps ?? ["Đã phân tích qua AWS Bedrock."],
      traceId: `TR-AWS-${Date.now().toString(36).toUpperCase()}`,
    };
  }

  /**
   * Sinh câu hỏi phản tư Socratic qua AWS Bedrock
   */
  async generateSocraticInquiry(
    payload: TransactionPayload,
    evaluation: CoercionEvaluation
  ): Promise<SocraticInquiry | null> {
    if (!this.client || evaluation.level < 2) return null;

    const prompt = `
Người dùng đang chuẩn bị chuyển khoản có dấu hiệu bị lừa đảo hoặc thao túng tâm lý:
Nội dung: "${payload.memo}", Số tiền: ${payload.amount} đ, Tài khoản nhận: ${payload.recipientName}.

Hãy tạo 1 câu hỏi phản tư nhận thức (Socratic Inquiry) nhằm đánh thẳng vào mâu thuẫn phi lý của bẫy lừa đảo (không dùng cảnh báo sáo rỗng).
Trả về JSON duy nhất:
{
  "heading": "Tiêu đề can thiệp",
  "description": "Giải thích ngắn vì sao giao dịch bất thường",
  "question": "Câu hỏi phản tư Socratic đặt nghi vấn",
  "options": [
    { "id": "opt_coerced", "label": "Câu trả lời biểu hiện bị thao túng", "isCoercedAnswer": true, "tag": "Rủi ro cao →" },
    { "id": "opt_voluntary", "label": "Câu trả lời biểu hiện tự nguyện hợp lý", "isCoercedAnswer": false, "tag": "Xem xét →" }
  ],
  "educationalTip": "Lời khuyên cốt lõi phòng chống bẫy này"
}
`.trim();

    const requestBody = {
      anthropic_version: "bedrock-2023-05-31",
      max_tokens: 800,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
    };

    const command = new InvokeModelCommand({
      modelId: this.modelId,
      contentType: "application/json",
      accept: "application/json",
      body: JSON.stringify(requestBody),
    });

    const response = await this.client.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    const contentText = responseBody.content?.[0]?.text || "{}";
    const jsonMatch = contentText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    return JSON.parse(jsonMatch[0]) as SocraticInquiry;
  }

  /**
   * Biên dịch chính sách ngôn ngữ tự nhiên thành mã luật AST
   */
  async compileNaturalLanguagePolicy(naturalText: string): Promise<string> {
    if (!this.client) {
      throw new Error("AWS Bedrock Client chưa được cấu hình.");
    }

    const prompt = `
Bạn là trình biên dịch chính sách rủi ro (Risk Policy Compiler) của MoMo.
Biên dịch câu chỉ thị chính sách bằng tiếng Việt sau thành biểu thức logic dạng mã DSL chuẩn:
"${naturalText}"

Chỉ trả về 1 dòng duy nhất biểu thức mã logic (bắt đầu bằng tên rule, điều kiện và hành động). Ví dụ:
rule_custom = (account.age < 7d) && nlp.has_coercion_cue(["..."]) => action.socratic_inquiry(level=2)
`.trim();

    const requestBody = {
      anthropic_version: "bedrock-2023-05-31",
      max_tokens: 200,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
    };

    const command = new InvokeModelCommand({
      modelId: this.modelId,
      contentType: "application/json",
      accept: "application/json",
      body: JSON.stringify(requestBody),
    });

    const response = await this.client.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    return responseBody.content?.[0]?.text?.trim() || `compiled_rule("${naturalText}") => active`;
  }
}
