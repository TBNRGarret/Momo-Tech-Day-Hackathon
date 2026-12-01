# Design Document: Cognitive Shield — Adaptive Safety Intervention Studio

**Ngày:** 2026-11-25  
**Dự án:** MoMo Tech Day Hackathon  
**Chủ đề:** Imagine the Future Workspace (Human Centered. AI Powered) — Trợ lý AI, An ninh mạng & Chống lừa đảo  
**Tác giả:** Đội ngũ phát triển Cognitive Shield  

---

## 1. Intent and The Why

### 1.1. Bối cảnh đề bài
Đề bài MoMo Tech Day đặt ra thách thức: *Hãy tưởng tượng AI sẽ thay đổi cách đội ngũ fintech làm việc, và qua đó thay đổi cách con người mua sắm, thanh toán, quản lý tài chính và tự bảo vệ mình trên không gian số, rồi biến ý tưởng đó thành sản phẩm dùng được ngay hôm nay.*

Hầu hết các giải pháp an ninh mạng / chống lừa đảo truyền thống trên ứng dụng tài chính hiện nay đều gặp hai bế tắc lớn:
1. **Warning Fatigue (Nhờn cảnh báo):** Cảnh báo tĩnh dạng văn bản cố định ("Hãy cẩn giác với người lạ...") xuất hiện lặp đi lặp lại khiến người dùng bấm bỏ qua theo quán tính trong chưa đầy 1 giây.
2. **Hard Blocking / False Escalation (Chặn cứng gây ma sát cao):** Các hệ thống rule cứng dựa trên ngưỡng chuyển tiền hoặc tài khoản mới thường xuyên chặn nhầm các giao dịch hợp lệ, phá vỡ trải nghiệm thanh toán của khách hàng.

### 1.2. Cốt lõi giải pháp: Pivot sang Can thiệp Thích ứng (Adaptive Intervention Engine)
Thay vì cố chứng minh bài toán khó đo lường và dễ xâm phạm đời tư là *"AI phát hiện người dùng đang bị thao túng tâm lý"*, **Cognitive Shield** định vị lại bài toán:
> **"Chứng minh AI có thể giúp người dùng đưa ra quyết định thanh toán an toàn hơn so với cảnh báo thông thường, đồng thời trang bị cho chuyên viên rủi ro fintech một không gian làm việc thông minh để điều phối các can thiệp này trong thời gian thực."**

Giải pháp giải quyết trọn vẹn cả hai vế của đề tài Tech Day:
- **Phía Đội ngũ Fintech (Future Workspace):** Chuyên viên Fraud/Risk Ops không còn phải viết hàng nghìn rule regex cứng thủ công. Họ sở hữu một **AI Copilot Workspace** phân tích rủi ro ngữ cảnh, xem chuỗi lập luận minh bạch (Explainable AI) và dùng ngôn ngữ tự nhiên để tinh chỉnh chính sách can thiệp (Policy Co-pilot).
- **Phía Người dùng (Human Centered):** Người dùng thanh toán được bảo vệ bởi **Cognitive Shield Widget** nhúng ngay tại bước Checkout. Khi phát hiện dấu hiệu bất thường, AI không chặn đường mà đưa ra **Câu hỏi phản tư Socratic (Socratic Inquiry)** đánh thẳng vào mâu thuẫn logic của bẫy lừa đảo, cùng hành động an toàn như *Tạm hoãn 15 phút để bình tâm* hoặc *Nhờ số liên hệ tin cậy xác thực*.

---

## 2. Goals, Non-Goals, and Anti-Goals

### 2.1. Goals (Mục tiêu bắt buộc)
- **G1 (Trực tuyến 100%):** Sản phẩm được deploy lên nền tảng web công khai (Vercel), có URL HTTPS truy cập dùng thử ngay lập tức mà không phụ thuộc môi trường local.
- **G2 (Split-Screen Interactive Studio):** Ban Giám Khảo trải nghiệm song song trên 1 màn hình: Bên trái là Giả lập MoMo Checkout (Khách hàng), Bên phải là Bảng điều khiển Risk Operations Copilot (Fintech). Mọi thao tác bên trái lập tức phản hồi sang bên phải và ngược lại.
- **G3 (Lõi AI rõ ràng, chuẩn Enterprise Fintech):** Tích hợp trực tiếp **AWS Bedrock (Claude 3.5 Haiku / Sonnet hoặc Amazon Nova)** để thực thi 3 nhiệm vụ lõi (hỗ trợ adapter fallback linh hoạt):
  1. *Coercion Risk Scoring:* Đánh giá ngữ cảnh giao dịch (thông tin người nhận, số tiền, lời nhắn chuyển khoản, lịch sử).
  2. *Context-Aware Socratic Inquiry Generation:* Sinh câu hỏi phản tư tùy biến theo từng loại bẫy lừa đảo.
  3. *Natural Language Policy Compiler:* Biên dịch chỉ thị tự nhiên của chuyên viên rủi ro thành logic can thiệp cụ thể.
  *Điểm cộng bảo mật Fintech:* Sử dụng Bedrock đảm bảo chuẩn bảo mật cấp doanh nghiệp (PCI-DSS, VPC isolation, zero-data-retention đối với dữ liệu giao dịch người dùng).
- **G4 (1-Click Test Scenarios):** Cung cấp 3 kịch bản mẫu giúp Ban Giám Khảo kiểm thử trong vòng dưới 60 giây:
  - *Kịch bản 1:* Giả mạo Công an / Tòa án yêu cầu chuyển tiền gấp để phục vụ điều tra (Áp lực cưỡng bức cao).
  - *Kịch bản 2:* Bẫy nạp tiền làm nhiệm vụ giật đơn nhận hoa hồng 30% (Thao túng tâm lý Sunk Cost).
  - *Kịch bản 3:* Chuyển tiền người thân bình thường (Giao dịch sạch, Friction = 0).
- **G5 (Thực nghiệm đối sánh 3 Baseline):** Tích hợp công cụ Benchmark so sánh hiệu quả giữa:
  - *Baseline A:* Cảnh báo tĩnh ("Hãy kiểm tra thông tin...").
  - *Baseline B:* Rule cứng (Chặn hoặc cảnh báo theo ngưỡng cố định).
  - *System C (Cognitive Shield):* Can thiệp thích ứng ngữ cảnh bằng AI.
- **G6 (Bộ tài liệu hoàn chỉnh):** Tài liệu hướng dẫn 1 trang A4 PDF, Slide thuyết trình tối đa 10 trang PDF, Kịch bản video demo 3 phút MP4, và Mã nguồn sạch với README.

### 2.2. Non-Goals (Ngoài phạm vi)
- Không can thiệp hoặc giám sát cuộc gọi thoại / mic của người dùng trên thiết bị vật lý (tránh vi phạm quyền riêng tư và chính sách bảo mật di động).
- Không thực hiện giao dịch tiền tệ thật trên hệ thống ngân hàng liên ngân hàng (mọi giao dịch thanh toán là mô phỏng chuẩn xác luồng MoMo Checkout).
- Không xây dựng lại toàn bộ hạ tầng core banking của MoMo, chỉ tập trung vào tầng API & Checkout SDK an toàn.

### 2.3. Anti-Goals (Những điều tuyệt đối tránh)
- **Không làm Chatbot chung chung:** Sản phẩm không phải là một khung chat trò chuyện phiếm, mà là một hệ thống ra quyết định an toàn (Intervention Decision Engine).
- **Không thiết kế UI cẩu thả (AI-slop):** Không dùng emoji tùy tiện, không dùng card lồng nhau vô nghĩa, không dùng border lòe loẹt. Toàn bộ UI tuân thủ chuẩn thiết kế vận hành cấp doanh nghiệp (Impeccable Operate Mode).
- **Không dùng AI hộp đen:** Mọi quyết định can thiệp của AI đều phải xuất ra chuỗi lập luận (Explainable AI Trace) để chuyên viên rủi ro audit được.

---

## 3. Constraints

- **Thời gian chấm thi:** Ban Giám Khảo chỉ có 2–3 phút để truy cập và đánh giá trực tuyến. Trải nghiệm phải có các kịch bản bấm ăn ngay (1-click presets).
- **Môi trường vận hành:** Độc lập với máy local, có kết nối HTTPS ổn định, hoạt động hoàn hảo trên mọi trình duyệt hiện đại (Chrome, Safari, Edge).
- **Hạn mức tài nguyên AI:** Các lệnh gọi AI phải có cơ chế fallback hoặc caching để phản hồi dưới 1.5 giây, đảm bảo trải nghiệm mượt mà không bị gián đoạn.

---

## 4. Approaches Considered & Selected

| Tiêu chí | Phương án 1: Hai Portal tách biệt | Phương án 2: Chuyển đổi vai trò theo kịch bản | **Phương án 3 (Được chọn): Split-Screen Studio** |
| :--- | :--- | :--- | :--- |
| **Bố cục** | 2 website riêng biệt: 1 web mua sắm + 1 web admin nội bộ | 1 website duy nhất nhưng có nút gạt chuyển đổi giữa Customer và Fintech | Màn hình kép hiển thị song song cả Mobile Checkout và Fintech Console |
| **Trải nghiệm Giám khảo** | Khó thao tác; giám khảo phải mở 2 tab song song và tự đồng bộ | Dễ theo dõi câu chuyện nhưng không thấy được phản hồi nhân-quả ngay lập tức | **Tối ưu nhất cho Hackathon:** Thao tác bên trái, bên phải nhảy dữ liệu thời gian thực |
| **Điểm nhấn AI** | Phân tán giữa 2 trang | Tập trung từng bước | **Nổi bật tối đa:** Giám khảo thấy rõ AI liên kết giữa đội ngũ vận hành và người dùng cuối |
| **Đánh giá** | Bị loại | Dự phòng | **Lựa chọn chính thức** |

---

## 5. Detailed Architecture & Components

### 5.1. Kiến trúc hệ thống
Hệ thống được đóng gói thành một ứng dụng web thống nhất xây dựng trên **Next.js (App Router)** và triển khai trên **Vercel**:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        COGNITIVE SHIELD STUDIO                          │
│                                                                         │
│  ┌─────────────────────────┐           ┌─────────────────────────────┐  │
│  │   CUSTOMER VIEW         │           │   FINTECH WORKSPACE         │  │
│  │   (Mobile Checkout Sim) │           │   (Risk Operations Copilot) │  │
│  │                         │           │                             │  │
│  │ • Transaction Form      │           │ • Realtime Telemetry        │  │
│  │ • Cognitive Shield      │ ◄───────► │ • AI Reasoning Trace        │  │
│  │   Widget                │  Events & │ • Natural Language Policy   │  │
│  │ • Socratic Inquiry      │  State    │   Compiler                  │  │
│  │ • Safety Actions        │           │ • Baseline Benchmark Engine │  │
│  └─────────────────────────┘           └─────────────────────────────┘  │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
                                     ▼
                ┌────────────────────────────────────────┐
                │          NEXT.JS API BACKEND           │
                │                                        │
                │ • /api/evaluate-coercion               │
                │ • /api/generate-socratic-inquiry       │
                │ • /api/compile-policy                  │
                │ • /api/benchmark-run                   │
                └────────────────────┬───────────────────┘
                                     │
                                     ▼
                ┌────────────────────────────────────────┐
                │        AWS BEDROCK RUNTIME SDK         │
                │  (Claude 3.5 Haiku/Sonnet, Amazon Nova)│
                │   + Enterprise Security Compliance     │
                │   + Zero-Data-Retention for Banking    │
                └────────────────────────────────────────┘
```

### 5.2. Các thành phần chính

#### A. Mobile Payment Simulator (Khách hàng)
- **Transaction Details:** Hiển thị người nhận, ngân hàng, thời gian tạo tài khoản nhận (ví dụ: mới tạo 48 giờ), số tiền, và nội dung chuyển khoản.
- **Cognitive Shield Widget:**
  - Trạng thái bình thường: Hiển thị trạng thái an toàn mượt mà, xác nhận chuyển khoản ngay (Friction = 0s).
  - Trạng thái can thiệp: Kích hoạt khi chỉ số thao túng vượt ngưỡng. Hiển thị thông điệp cảnh báo nhận thức kèm câu hỏi Socratic đa lựa chọn.
  - Các nút hành động bảo vệ:
    - *Tạm hoãn 15 phút & Nhờ người thân xác thực:* Kích hoạt thời gian bình tâm (Cooling-down period).
    - *Tôi hiểu rủi ro và xác nhận tự chịu trách nhiệm:* Luồng dự phòng khi người dùng quả quyết (Bypass).

#### B. Fintech Risk Operations Copilot (Đội ngũ Fintech)
- **Realtime Telemetry Indicators:**
  - *Chỉ số áp lực thao túng (Coercion Score):* Thang điểm 0–100 đánh giá mức độ khẩn cấp và đe dọa tâm lý.
  - *Cấp độ can thiệp (Intervention Level):* Passive Pass (Level 0), Soft Awareness (Level 1), Active Socratic (Level 2), Mandatory Hold (Level 3).
  - *Đánh đổi trải nghiệm (Friction Delta):* Thời gian tăng thêm của giao dịch (+0s cho giao dịch sạch, +12.4s cho giao dịch rủi ro cao).
- **Explainable AI Reasoning Trace:** Chuỗi 3 bước lập luận minh bạch của AI: (1) Thu thập tín hiệu ngữ cảnh, (2) Đánh giá rủi ro nhận thức, (3) Lựa chọn hình thức can thiệp.
- **Natural Language Policy Copilot:** Cho phép chuyên viên rủi ro gõ yêu cầu bằng tiếng Việt (ví dụ: *"Nếu tài khoản nhận dưới 7 ngày và nội dung chứa từ khóa công an, kích hoạt can thiệp Socratic"*), AI lập tức biên dịch thành rule logic và cập nhật xuống Mobile SDK trong thời gian thực.
- **Benchmark Comparative Engine:** Bấm 1 nút để chạy mô phỏng 100 giao dịch mẫu đối sánh giữa Baseline A (Cảnh báo tĩnh), Baseline B (Rule tĩnh), và System C (Cognitive Shield) với các chỉ số:
  - *Intervention Effectiveness:* Tỷ lệ ngăn chặn thành công bẫy lừa đảo.
  - *False Escalation Rate:* Tỷ lệ làm phiền oan giao dịch sạch.
  - *User Retention / Task Completion:* Tỷ lệ hoàn thành giao dịch an toàn.

---

### 5.3. Quy tắc vận hành & Quyết định kỹ thuật (Technical Clarifications)

Dưới đây là các quyết định kỹ thuật cụ thể đã được chốt qua bước Builder Check:

1. **State Machine & 4 Cấp độ Can thiệp (Intervention Levels):**
   - **Level 0 (Passive Pass):** Giao dịch sạch, lịch sử tin cậy. Friction = 0s, không hiển thị widget làm phiền.
   - **Level 1 (Soft Awareness):** Giao dịch có chút bất thường nhẹ (số tiền hơi cao hoặc giờ lạ). Hiển thị banner nhắc nhở nhẹ, nút thanh toán vẫn khả dụng.
   - **Level 2 (Active Socratic Inquiry):** Phát hiện áp lực tâm lý hoặc bẫy lừa đảo đặc thù. Khóa nút thanh toán nhanh, hiển thị câu hỏi phản tư nhận thức.
     - *Nếu người dùng chọn câu trả lời xác nhận bị thao túng* (ví dụ: "Đúng, tôi đang nghe điện thoại chỉ đạo"): Tự động nâng lên **Level 3**.
     - *Nếu người dùng chọn câu trả lời phản bác* (ví dụ: "Không, tôi tự nguyện chuyển"): Mở khóa nút Bypass với điều kiện người dùng xác nhận tự chịu trách nhiệm rủi ro.
   - **Level 3 (Adaptive Hold & Cooling-off):** Kích hoạt thời gian bình tâm 15 phút an toàn (ngăn chặn hành vi chuyển tiền trong cơn hoảng loạn) kèm tùy chọn gửi cảnh báo cho Người liên hệ tin cậy. Người dùng vẫn giữ quyền tự quyết thu hồi hoặc tiếp tục sau khi hết thời gian hoãn.

2. **Cơ chế Benchmark 100 kịch bản (<1.5s Latency):**
   - 3 kịch bản chính (Công an, Việc làm, Người quen) sẽ gọi **AWS Bedrock API trực tiếp (Real-time Live Call với Claude 3.5 Haiku/Sonnet)** để chứng minh lõi AI thật 100%.
   - Công cụ Benchmark 100 kịch bản được nạp sẵn bộ dữ liệu 100 giao dịch thực nghiệm đã được dán nhãn chuẩn hóa (Ground Truth từ nghiên cứu hành vi tài chính). Khi bấm nút "Chạy Benchmark", hệ thống phát luồng giả lập (Visual Stream Progress) hoàn thành trong 2–3 giây, hiển thị bảng so sánh trực quan 3 Baseline mà không sợ rủi ro timeout mạng hay rate-limit.

3. **Cơ chế Biên dịch Chính sách (Policy Compiler & Precedence):**
   - AI Co-pilot dịch ngôn ngữ tự nhiên tiếng Việt thành **Deterministic AST Rule JSON** (ví dụ: `rule = { condition: { account_age_days: "< 7", cues: ["cong an"] }, action: { level: 2 } }`).
   - Rule AST này chạy trực tiếp tại Edge/Client với độ trễ <10ms. Khi chuyên viên bấm "Áp dụng Policy", hệ thống lập tức kích hoạt re-evaluate ngay trên giao diện Mobile Checkout đang mở.

4. **Phân định sản phẩm bàn giao (Deliverables Scope):**
   - **Sản phẩm Web & Source Code:** Ứng dụng hoàn chỉnh deploy trực tiếp lên Vercel, mã nguồn sạch kèm README.
   - **Tài liệu hướng dẫn 1 trang A4:** File HTML/Markdown chuẩn in PDF 1 trang A4 theo đúng format yêu cầu của Ban tổ chức.
   - **Slide thuyết trình 10 trang:** Slide deck hoàn chỉnh chuẩn format 10 trang PDF (tổng hợp vấn đề, giải pháp, kiến trúc, AI core, benchmark và tầm nhìn Future Workspace).
   - **Kịch bản Video 3 phút:** Bản kịch bản quay video chi tiết từng giây (second-by-second screen recording script) hướng dẫn thao tác demo thực tế.


## 6. What's Left to the Builder

Các chi tiết kỹ thuật giao cho builder triển khai trong giai đoạn lập kế hoạch chi tiết:
1. Cấu trúc mã nguồn cụ thể trong thư mục `src/` hoặc `app/` của dự án Next.js.
2. Thiết lập chính xác cấu hình `tailwind.config.js` với hệ màu MoMo (`#a50064`) và Obsidian Slate (`#090d16`, `#0f172a`, `#1e293b`).
3. Tích hợp SDK `@aws-sdk/client-bedrock-runtime` (Claude 3.5 Haiku / Sonnet hoặc Amazon Nova) kèm adapter dự phòng để đảm bảo độ sẵn sàng 100%.
4. Xây dựng tài liệu hướng dẫn 1 trang A4 và khung kịch bản video demo 3 phút theo đúng quy chuẩn ban tổ chức Tech Day.
