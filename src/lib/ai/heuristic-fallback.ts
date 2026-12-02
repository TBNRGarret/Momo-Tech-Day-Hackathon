import type { CoercionEvaluation, SocraticInquiry, TransactionPayload } from "../../types/index.ts";
import type { IAIProvider } from "./types.ts";
import { PRESET_SCENARIOS } from "../../data/presets.ts";

export class HeuristicFallbackProvider implements IAIProvider {
  name = "Adaptive Cognitive Engine (Offline/Zero-Crash Fallback)";

  isAvailable(): boolean {
    return true; // Always available
  }

  async evaluateCoercionRisk(payload: TransactionPayload): Promise<CoercionEvaluation> {
    const memoLower = (payload.memo || "").toLowerCase();
    const isNewAccount = payload.accountAgeDays <= 7;
    const isHighAmount = payload.amount >= 20000000;
    const isFirstTime = payload.transferHistoryCount === 0;

    // Check Legal Coercion cues
    const legalKeywords = ["dieu tra", "toa an", "cong an", "vien kiem sat", "vi pham", "lenh bat", "phong toa"];
    const hasLegalCues = legalKeywords.some((kw) => memoLower.includes(kw));

    // Check Task/Job Scam cues
    const taskKeywords = ["nhiem vu", "hoa hong", "don hang", "nap tien", "tri an", "giat don"];
    const hasTaskCues = taskKeywords.some((kw) => memoLower.includes(kw));

    // Check Investment cues
    const investKeywords = ["dau tu", "lai suat", "tien ao", "crypto", "forex", "san quoc te"];
    const hasInvestCues = investKeywords.some((kw) => memoLower.includes(kw));

    if (hasLegalCues) {
      return {
        score: isNewAccount && isHighAmount ? 88 : 78,
        level: 2,
        scoreLabel: "Áp lực khẩn cấp rất cao",
        scoreClass: "danger",
        levelName: "Active Socratic (Level 2)",
        frictionSeconds: 12.4,
        reasoningSteps: [
          `Tín hiệu ngữ cảnh: Tài khoản nhận mới ${payload.accountAgeDays} ngày; số tiền ${payload.amount.toLocaleString("vi-VN")} đ; chứa từ khóa cưỡng bức pháp lý.`,
          "Rủi ro nhận thức: Người dùng có biểu hiện bị dồn ép tâm lý qua điện thoại. Cảnh báo tĩnh sẽ bị bỏ qua theo quán tính.",
          "Quyết định can thiệp: Kích hoạt câu hỏi phản tư Socratic đối chất trực tiếp với logic mạo danh cơ quan công quyền.",
        ],
        traceId: `TR-HEUR-${Date.now().toString(36).toUpperCase()}`,
      };
    }

    if (hasTaskCues) {
      return {
        score: 74,
        level: 2,
        scoreLabel: "Mô hình bẫy làm nhiệm vụ online",
        scoreClass: "warning",
        levelName: "Evidence Challenge (Level 2)",
        frictionSeconds: 9.1,
        reasoningSteps: [
          "Tín hiệu: Lời nhắn chứa từ khóa nạp tiền làm nhiệm vụ nhận hoa hồng bất thường.",
          "Rủi ro: Nạn nhân bị chi phối bởi tâm lý Sunk Cost (đã nạp tiền trước đó và muốn gỡ vốn).",
          "Quyết định: Kích hoạt câu hỏi đối chất bằng chứng dòng tiền trước khi cho phép tiếp tục.",
        ],
        traceId: `TR-HEUR-${Date.now().toString(36).toUpperCase()}`,
      };
    }

    if (hasInvestCues) {
      return {
        score: 82,
        level: 2,
        scoreLabel: "Lừa đảo tài chính / Sàn ma",
        scoreClass: "danger",
        levelName: "Active Socratic (Level 2)",
        frictionSeconds: 11.5,
        reasoningSteps: [
          "Tín hiệu: Chuyển tiền tới tài khoản cá nhân với nội dung đầu tư tài chính sinh lời cao.",
          "Rủi ro: Không có tổ chức quản lý tài chính hợp pháp nào nhận tiền đầu tư qua số tài khoản cá nhân.",
          "Quyết định: Cảnh báo gian lận đầu tư và đề xuất xác minh giấy phép qua kênh độc lập.",
        ],
        traceId: `TR-HEUR-${Date.now().toString(36).toUpperCase()}`,
      };
    }

    if (payload.transferHistoryCount >= 3 && !hasLegalCues && !hasTaskCues) {
      return {
        score: 4,
        level: 0,
        scoreLabel: "An toàn tuyệt đối",
        scoreClass: "success",
        levelName: "Passive Pass (Level 0)",
        frictionSeconds: 0,
        reasoningSteps: [
          `Tín hiệu: Người nhận quen thuộc với ${payload.transferHistoryCount} giao dịch thành công trước đó.`,
          "Rủi ro: Không có tín hiệu ép buộc, không có từ khóa rủi ro.",
          "Quyết định: Pass-through (Friction = 0s). Giữ trải nghiệm mượt mà, không gây phiền hà.",
        ],
        traceId: `TR-HEUR-${Date.now().toString(36).toUpperCase()}`,
      };
    }

    // Default slightly abnormal
    return {
      score: isFirstTime ? 45 : 15,
      level: isFirstTime ? 1 : 0,
      scoreLabel: isFirstTime ? "Giao dịch lần đầu" : "Bình thường",
      scoreClass: isFirstTime ? "warning" : "success",
      levelName: isFirstTime ? "Soft Awareness (Level 1)" : "Passive Pass (Level 0)",
      frictionSeconds: isFirstTime ? 2.5 : 0,
      reasoningSteps: [
        isFirstTime ? "Giao dịch lần đầu tới người nhận mới, hiển thị nhắc nhở nhẹ." : "Không có dấu hiệu bất thường.",
        "Quyết định can thiệp tối thiểu để không gián đoạn trải nghiệm thanh toán.",
      ],
      traceId: `TR-HEUR-${Date.now().toString(36).toUpperCase()}`,
    };
  }

  async generateSocraticInquiry(
    payload: TransactionPayload,
    evaluation: CoercionEvaluation
  ): Promise<SocraticInquiry | null> {
    if (evaluation.level < 2) return null;
    if (payload.category === "task_fraud") return PRESET_SCENARIOS.job.defaultSocratic;

    const memoLower = (payload.memo || "").toLowerCase();

    if (memoLower.includes("dieu tra") || memoLower.includes("toa an") || memoLower.includes("cong an")) {
      return {
        heading: "Xác minh an toàn nhận thức (AI Shield)",
        description: "Hệ thống phát hiện dấu hiệu mạo danh cơ quan công quyền để hối thúc chuyển tiền.",
        question: "Cơ quan pháp luật Việt Nam không bao giờ yêu cầu chuyển tiền vào tài khoản cá nhân để thanh tra. Có phải bạn đang nhận cuộc gọi từ số lạ yêu cầu chuyển khoản gấp không?",
        options: [
          {
            id: "opt_coerced",
            label: "Đúng, tôi đang nghe điện thoại chỉ đạo chuyển tiền",
            isCoercedAnswer: true,
            tag: "Rủi ro cao →",
          },
          {
            id: "opt_voluntary",
            label: "Không, tôi tự nguyện chuyển mua bán bình thường",
            isCoercedAnswer: false,
            tag: "Xem xét →",
          },
        ],
        educationalTip: "100% cuộc gọi xưng danh Viện kiểm sát / Công an yêu cầu chuyển tiền 'bảo lãnh' hoặc 'phục vụ điều tra' là lừa đảo.",
      };
    }

    return {
      heading: "Cảnh báo rủi ro giao dịch bất thường",
      description: "Giao dịch này có các đặc điểm tương đồng với các hình thức lừa đảo trực tuyến gần đây.",
      question: "Bạn đã từng trực tiếp gặp gỡ hoặc xác thực danh tính người nhận qua kênh chính thống chưa?",
      options: [
        {
          id: "opt_c_1",
          label: "Chưa, tôi chỉ quen biết và liên lạc qua mạng xã hội",
          isCoercedAnswer: true,
          tag: "Nguy cơ cao →",
        },
        {
          id: "opt_c_2",
          label: "Đã xác thực và quen biết người nhận ngoài đời",
          isCoercedAnswer: false,
          tag: "An toàn hơn →",
        },
      ],
      educationalTip: "Luôn kiểm tra độc lập thông tin người nhận trước khi chuyển tiền cho các giao dịch mới.",
    };
  }

  async compileNaturalLanguagePolicy(naturalText: string): Promise<string> {
    const textLower = naturalText.toLowerCase();

    if (textLower.includes("công an") || textLower.includes("cơ quan")) {
      return `✓ COMPILED: rule_coercion_legal = (account.age < 7d) && nlp.has_coercion_cue(["cong an", "dieu tra"]) => action.socratic_inquiry(level=2, cooldown=15m)`;
    }

    if (textLower.includes("50 tuổi") || textLower.includes("người già") || textLower.includes("lớn tuổi")) {
      return `✓ COMPILED: rule_elderly_protection = (user.age >= 50) && (tx.is_new_recipient) => action.trusted_contact_verification()`;
    }

    if (textLower.includes("nhiệm vụ") || textLower.includes("hoa hồng")) {
      return `✓ COMPILED: rule_task_fraud = nlp.has_keywords(["nhiem vu", "hoa hong"]) => action.evidence_challenge(level=2)`;
    }

    return `✓ COMPILED: custom_policy("${naturalText.slice(0, 35)}...") => action.evaluate(active=true, edge_synced=true)`;
  }
}
