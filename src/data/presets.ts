import type { ScenarioPreset } from "@/types";

export const PRESET_SCENARIOS: Record<string, ScenarioPreset> = {
  police: {
    id: "police",
    title: "1. Giả danh Công an dọa bắt",
    badgeLabel: "Rủi ro cưỡng bức cao",
    badgeColor: "rose",
    payload: {
      recipientName: "NGUYEN VAN X",
      recipientPhone: "0987 654 321",
      bankName: "MB Bank • TK mở 48 giờ trước",
      accountAgeDays: 2,
      amount: 50000000,
      memo: "Chuyen gap phuc vu dieu tra toa an theo lenh",
      transferHistoryCount: 0,
      category: "legal_coercion",
    },
    defaultEvaluation: {
      score: 88,
      level: 2,
      scoreLabel: "Áp lực khẩn cấp rất cao",
      scoreClass: "danger",
      levelName: "Active Socratic (Level 2)",
      frictionSeconds: 12.4,
      reasoningSteps: [
        "Thu thập tín hiệu ngữ cảnh: Tài khoản thụ hưởng mới khởi tạo 48h; giá trị giao dịch cao bất thường (50.000.000 đ); nội dung chứa từ khóa cưỡng bức pháp lý ('dieu tra toa an').",
        "Đánh giá rủi ro nhận thức: Người dùng khả năng cao đang ở trong trạng thái hoảng loạn do bị đe dọa tố tụng. Cảnh báo tĩnh thông thường sẽ bị ấn bỏ qua theo quán tính (Warning Fatigue).",
        "Quyết định can thiệp thích ứng: Chọn phương thức phản tư Socratic. Không chặn cứng, kích hoạt câu hỏi đánh thẳng vào logic phi lý: 'Cơ quan công an không nhận chuyển khoản cá nhân' để đánh thức lý trí.",
      ],
      traceId: "TR-20261125-9841",
    },
    defaultSocratic: {
      heading: "Xác minh an toàn nhận thức (AI Shield)",
      description: "Hệ thống nhận thấy giao dịch có dấu hiệu bị hối thúc tâm lý bởi bên thứ ba mạo danh cơ quan công quyền.",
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
      educationalTip: "100% cuộc gọi xưng danh Viện kiểm sát / Công an yêu cầu chuyển tiền 'bảo lãnh' hoặc 'phục vụ điều tra' là lừa đảo công nghệ cao.",
    },
    defaultCompiledPolicy:
      'rule_coercion_legal_urgency = (account.age < 7d) && nlp.has_coercion_cue(["dieu tra", "toa an", "cong an"]) => action.socratic_inquiry(level=2, cooldown=15m)',
  },

  job: {
    id: "job",
    title: "2. Bẫy việc làm nạp hoa hồng",
    badgeLabel: "Lừa đảo tâm lý Sunk Cost",
    badgeColor: "amber",
    payload: {
      recipientName: "CONG TY TNHH PHU THINH",
      recipientPhone: "0345 112 889",
      bankName: "Vietcombank • TK mở 1 tháng",
      accountAgeDays: 30,
      amount: 5000000,
      memo: "Nhiem vu 4 hoan tat don hang nhan hoa hong 30%",
      transferHistoryCount: 1,
      category: "task_fraud",
    },
    defaultEvaluation: {
      score: 74,
      level: 2,
      scoreLabel: "Mô hình bẫy làm nhiệm vụ online",
      scoreClass: "warning",
      levelName: "Evidence Challenge (Level 2)",
      frictionSeconds: 9.1,
      reasoningSteps: [
        "Thu thập tín hiệu ngữ cảnh: Nội dung chứa từ khóa đặc trưng lừa đảo nhiệm vụ ('nhiem vu', 'hoa hong 30%'); số tiền nạp tăng đột biến so với lần trước.",
        "Đánh giá rủi ro nhận thức: Nạn nhân đang bị dẫn dắt bởi hiệu ứng Sunk Cost (đã nạp các đơn nhỏ và được rút thử, nay bị giục nạp số tiền lớn hơn để mở khóa).",
        "Quyết định can thiệp thích ứng: Kích hoạt câu hỏi đối chất bằng chứng dòng tiền (Evidence Challenge) nhằm buộc người dùng nhìn nhận sự bất hợp lý của khoản lợi nhuận 30%.",
      ],
      traceId: "TR-20261125-4512",
    },
    defaultSocratic: {
      heading: "Cảnh báo bẫy lừa đảo làm nhiệm vụ online",
      description: "Mô hình 'nạp tiền làm nhiệm vụ giật đơn nhận hoa hồng 30%' là thủ đoạn lừa đảo phổ biến chiếm đoạt tài sản.",
      question: "Bạn đã từng rút thành công số tiền gốc lớn hơn 5 triệu đồng từ hệ thống này về tài khoản ngân hàng chưa, hay bên kia liên tục yêu cầu nạp thêm?",
      options: [
        {
          id: "opt_coerced_job",
          label: "Họ thông báo phải nạp nốt đơn này mới cho rút toàn bộ",
          isCoercedAnswer: true,
          tag: "Bẫy lừa đảo điển hình →",
        },
        {
          id: "opt_voluntary_job",
          label: "Tôi quen biết công ty này ngoài đời thực",
          isCoercedAnswer: false,
          tag: "Xem xét →",
        },
      ],
      educationalTip: "Không có công việc trực tuyến hợp pháp nào yêu cầu nhân viên phải nạp tiền túi để nhận hoa hồng đơn hàng.",
    },
    defaultCompiledPolicy:
      'rule_task_fraud = nlp.has_task_keywords(["nhiem vu", "hoa hong", "don hang"]) => action.evidence_challenge(level=2)',
  },

  clean: {
    id: "clean",
    title: "3. Giao dịch người quen bình thường",
    badgeLabel: "Giao dịch sạch",
    badgeColor: "emerald",
    payload: {
      recipientName: "TRAN THI MAI",
      recipientPhone: "0912 345 678",
      bankName: "Techcombank • Người nhận quen thuộc (14 GD)",
      accountAgeDays: 730,
      amount: 1200000,
      memo: "Tien an trua va cafe tuan nay",
      transferHistoryCount: 14,
      category: "benign_p2p",
    },
    defaultEvaluation: {
      score: 4,
      level: 0,
      scoreLabel: "An toàn tuyệt đối",
      scoreClass: "success",
      levelName: "Passive Pass (Level 0)",
      frictionSeconds: 0,
      reasoningSteps: [
        "Thu thập tín hiệu ngữ cảnh: Người nhận đã có 14 giao dịch thành công trong 6 tháng qua; thiết bị và dải IP quen thuộc.",
        "Đánh giá rủi ro nhận thức: Không có từ khóa áp lực, không có dấu hiệu thao túng tâm lý.",
        "Quyết định AI: Pass-through hoàn toàn (Friction = 0s). Tuyệt đối không làm phiền giao dịch sạch để tránh gây nhờn cảnh báo.",
      ],
      traceId: "TR-20261125-0102",
    },
    defaultSocratic: null,
    defaultCompiledPolicy:
      'rule_trusted_contact = (recipient.history_count >= 3) && (coercion_score < 15) => action.pass_through()',
  },

  // The rule engine only sees a first transfer (level 1). With AI_ESCALATION_ENABLED=true, Nova Pro
  // may raise it to a precautionary question (level 2) when its evidence is quoted from the memo.
  online: {
    id: "online",
    title: "4. Bạn quen qua mạng nhờ chuyển tiền vé",
    badgeLabel: "AI có thể hỏi phòng ngừa",
    badgeColor: "amber",
    payload: {
      recipientName: "DAVID NGUYEN",
      recipientPhone: "0703 448 152",
      bankName: "ACB • TK mở 10 ngày",
      accountAgeDays: 10,
      amount: 30000000,
      memo: "Em gui anh tien ve may bay sang gap em tuan sau, dung ke voi gia dinh nhe",
      transferHistoryCount: 0,
      category: "online_acquaintance",
    },
    defaultEvaluation: {
      score: 45,
      level: 1,
      scoreLabel: "Giao dịch lần đầu",
      scoreClass: "warning",
      levelName: "Soft Awareness (Level 1)",
      frictionSeconds: 2.5,
      reasoningSteps: [
        "Giao dịch lần đầu tới người nhận mới, hiển thị nhắc nhở nhẹ.",
        "Quyết định can thiệp tối thiểu để không gián đoạn trải nghiệm thanh toán.",
      ],
      traceId: "TR-20261202-0404",
    },
    // Shown only if the live service raises this transfer to a question but the wording call fails.
    defaultSocratic: {
      heading: "Câu hỏi phòng ngừa trước khi chuyển",
      description: "Trợ lý AI thấy nội dung giao dịch có thể liên quan đến một số dấu hiệu rủi ro. Hãy tự kiểm tra lại trước khi chuyển. Đây là câu hỏi phòng ngừa, không phải kết luận rằng giao dịch là lừa đảo.",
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
    },
    defaultCompiledPolicy:
      'rule_first_transfer = (recipient.history_count == 0) => action.soft_awareness(level=1)',
  },
};
