# Cognitive Shield · Kiến trúc và các tình huống demo

Bản ngày 27/11/2026, cập nhật 02/12/2026 (Nova Pro, preset 4, leo thang AI có kiểm soát). Hai giao diện hiện có là Risk Ops tại `/risk-ops` và checkout theo quyết định tại `/checkout`, cùng bốn preset tại `/`. Trong sơ đồ kiến trúc, nét liền biểu diễn luồng đã có mã nguồn. Nét đứt biểu diễn phần đề xuất. Tất cả mã ví, giao dịch, đơn hàng và trình báo trong demo là dữ liệu tổng hợp của đội.

## 1. Kiến trúc hệ thống

```mermaid
flowchart TB
  O["Chuyên viên Risk Ops"] --> UI["Hồ sơ và Copilot · /risk-ops"]
  UI -->|"Câu hỏi, hồ sơ, mốc giờ, mã chứng từ ẩn"| API["POST /api/investigate"]
  DB[("206 giao dịch đã ghi sổ<br/>đơn hàng và trình báo")] --> SNAP["Lọc hồ sơ theo thời điểm và bằng chứng được xem"]
  API --> SNAP
  SNAP --> F["Tạo nhận định và mã nguồn chứng minh"]
  F --> SEL{"Chọn nhận định liên quan"}
  SEL --> BR["Bedrock Converse"]
  SEL --> OA["OpenAI Responses"]
  SEL --> LOC["Tra cứu cục bộ"]
  BR --> V["Máy chủ kiểm tra mã và trả nguồn gốc"]
  OA --> V
  LOC --> V
  V --> UI
  SNAP --> KB["KB theo ví · tính theo ví, kỳ và chiều tiền"]
  KB --> F
  O --> DEC["Quyết định của chuyên viên<br/>ví mục tiêu, căn cứ, giờ hiệu lực"]
  DEC --> CHECK["Tra cảnh báo trước khi xác nhận"]
  P["Người chuyển tiền"] --> MOB["Mobile Checkout · /"]
  MOB --> EVAL["Preset → /api/evaluate<br/>bộ luật quyết định mức; Nova Pro chỉ có thể nâng lên câu hỏi phòng ngừa<br/>mức 2 → /api/socratic"]
  EVAL --> W["Widget trước xác nhận"]
  P --> CHECK
  CHECK --> W
```

Risk Ops hiện dựng cùng loại snapshot ở giao diện và máy chủ. API tự dựng lại snapshot trước khi chọn nhận định. Với cloud, model chọn mã nhận định từ tập ứng viên. Nếu thiếu quyền, timeout hoặc kết quả không hợp lệ, máy chủ dùng tra cứu cục bộ. Cả ba chế độ đều mở bằng chứng từ snapshot.

### KB theo ví trong Copilot

```mermaid
flowchart LR
  Q["W201 nhận bao nhiêu ngày 06/11?"] --> S["Phạm vi truy vấn<br/>W201 · 06/11 · chiều nhận"]
  S --> F["Lọc sổ trong snapshot<br/>đến đúng mốc chuyên viên được xem"]
  F --> A["Cộng 19 khoản thu<br/>4.750.000đ"]
  A --> C["Trả lời tiếng Việt<br/>mở được 19 giao dịch"]
  S -->|"Phạm vi chưa rõ"| CL["Hỏi lại để làm rõ"]
```

KB tính tổng từ giao dịch hiển thị của ví và ghi kỳ tra cứu trong kết quả. Đích chung cần ít nhất hai ví gửi phân biệt. Quan hệ góp chung có nguồn từ giao dịch lịch sử và các khoản thu xác nhận người tham gia đợt hiện tại.

## 2. Áo lớp · CASE-01

```mermaid
flowchart TB
  H["Lịch sử góp tiền sân bóng và liên hoan"] --> X["14 người gửi có liên hệ qua các đợt góp trước"]
  A["48 ví × 250.000đ<br/>08:00–10:59"] --> W["W101 nhận 12.000.000đ"]
  W -->|"11:09 · 11.800.000đ"| D["D101 · xưởng in"]
  I["DH-2011 · phát hành 07:45<br/>48 áo · 11.800.000đ"] --> R{"Đối chiếu mã đơn, số tiền và ví nhận"}
  D --> R
  R -->|"Khớp"| E["Có căn cứ giải thích khoản trả xưởng<br/>chênh thu – chi trong ngày 200.000đ"]
  R -->|"Ẩn đơn"| M["Cần bổ sung chứng từ để xác minh mục đích chi"]
  X --> M
  E --> CLOSE["Bước 4 · chuyên viên ghi quyết định đóng cảnh báo"]
```

Tại 10:59, đơn đã tồn tại và khoản trả xưởng vẫn chưa xuất hiện. Khi ẩn đơn ở 11:09, Copilot dẫn khoản chi còn xem được và nêu rõ cần thêm chứng từ để xác minh mục đích chi.

## 3. Ví nghi gom · CASE-02

```mermaid
flowchart LR
  A["48 ví × 250.000đ"] --> W["W201"]
  W -->|"06/11, 13/11 và 11:09 ngày 20/11"| D["D201 · đích chung"]
  B["Các khoản thu ngày 17/11"] --> W2["W202"]
  W2 --> D
  C["Các khoản thu ngày 19/11"] --> W3["W203"]
  W3 --> D
  D --> O["Risk Ops mở từng nhánh và giao dịch gốc"]
  O --> E["Bước 4 · mở rộng điều tra D201"]
```

Hai hồ sơ W101 và W201 đều có giao dịch mẫu từ 05/10/2023. Mốc này chứng minh ví đã hoạt động vào ngày đó. Căn cứ điều tra D201 là các đợt chuyển tiền và các ví chung đích. Mục đích cá cược và nhận thức của chủ ví vẫn cần được xác minh.

## 4. Từ trình báo tới người chuyển tiếp theo · Bước 4

```mermaid
sequenceDiagram
  participant S as Người gửi W408
  participant O as Risk Ops
  participant D as Sổ quyết định
  participant C as Checkout
  participant U as Khách mới W900
  S->>O: 11:20 · RP-2011-01 trình báo bẫy nhiệm vụ
  O->>O: Đối chiếu giao dịch 250.000đ từ W408 vào W201
  O->>D: Chuyên viên phê duyệt cảnh báo cho W201, ghi giờ hiệu lực
  U->>C: 11:25 · chuẩn bị chuyển 5 triệu đồng
  C->>D: Tra đúng ví nhận và thời điểm lệnh
  alt W201 và đã có phê duyệt hiệu lực
    D-->>C: Căn cứ cảnh báo bẫy nhiệm vụ
    C-->>U: Có ai yêu cầu bạn nạp thêm để rút hoa hồng?
    U->>C: Dừng để kiểm tra, lệnh vẫn chưa chuyển
  else W101 hoặc trước phê duyệt
    D-->>C: Chưa có cảnh báo áp dụng từ trình báo này
  end
```

Lệnh chờ PT-2011-01 tra phê duyệt trong phiên trình duyệt theo ví nhận và thời điểm. Người chuyển có thể dừng để kiểm tra. Risk Ops nhìn thấy kết quả ở 11:25. Ví cần mở rộng điều tra là **D201**. Ví nhận tiền được xác minh qua trình báo và có thể bật cảnh báo là **W201**.

## 5. Bốn tình huống checkout đã có

```mermaid
flowchart LR
  P["Giả danh công an<br/>50 triệu · lần đầu chuyển"] --> P1["Đánh giá dấu hiệu bị hối thúc"]
  P1 --> P2["Hỏi về cuộc gọi yêu cầu chuyển gấp"]
  P2 --> P3["Người dùng xác nhận bị thúc ép<br/>mô phỏng bước tạm hoãn"]
  J["Bẫy nhiệm vụ<br/>5 triệu · hứa hoa hồng 30%"] --> J1["Đánh giá yêu cầu nạp tiền"]
  J1 --> J2["Hỏi đã rút được tiền hay phải nạp thêm"]
  J2 --> J3["Người dùng phản hồi ngay tại checkout"]
  N["Người quen<br/>1,2 triệu · 14 giao dịch trước"] --> N1["Đánh giá rủi ro thấp"]
  N1 --> N2["Luồng chuyển thông thường"]
  Q["Bạn quen qua mạng<br/>30 triệu · lần đầu chuyển · dặn giữ bí mật"] --> Q1["Bộ luật: nhắc nhẹ (mức 1)"]
  Q1 --> Q2["Nova Pro trích dấu hiệu có trong lời nhắn<br/>nâng lên câu hỏi phòng ngừa (mức 2)"]
  Q2 --> Q3["Người gửi tự trả lời<br/>AI không tạm hoãn, không kết luận lừa đảo"]
```

Bốn nhánh được kích hoạt bằng preset trong Studio. Preset 4 chỉ hiện câu hỏi phòng ngừa khi Bedrock trả lời hợp lệ và cờ `AI_ESCALATION_ENABLED` đang bật; nếu không, checkout giữ mức nhắc nhẹ của bộ luật. Chỉ thị chính sách ở Studio chỉ tạo quy tắc đề xuất cần chuyên viên duyệt và không thay đổi chính sách đang chạy. Với tình huống việc làm, lệnh chờ ở bước 4 có cách kích hoạt riêng dựa trên quyết định đã lưu cho ví nhận, kể cả khi lời nhắn chỉ ghi “thanh toan”.

## Roadmap · Sinh viên bị dụ làm trung gian (chưa triển khai)

```mermaid
flowchart LR
  A["Một người chuyển tiền"] --> B["Sinh viên nhận tiền vào ví lâu năm"]
  B -->|"Được người tuyển dụng yêu cầu chuyển tiếp"| C["Ví nhận kế tiếp"]
  A -->|"Trình báo giao dịch"| O["Risk Ops khớp mã giao dịch"]
  C --> O
  O --> V["Xác minh lời mời việc làm<br/>và hỗ trợ chủ ví nếu bị lợi dụng"]
```

Ca này chưa có fixture. Nó kiểm tra tình huống chỉ có một người gửi và chuyên viên phải tìm hiểu vai trò của chủ ví.

## 7. AWS nằm ở đâu?

| Thành phần | Điểm tích hợp và trạng thái | Cách xác minh trong demo |
|---|---|---|
| **Amazon Bedrock** | Đang chạy. Vercel chuyển tiếp bốn route AI qua HTTPS tới EC2; EC2 gọi Converse với Amazon Nova Pro (`us.amazon.nova-pro-v1:0`) bằng IAM role của instance, không dùng access key. Dùng cho Copilot (`src/lib/ai/investigation-provider.ts`) và Studio (đánh giá, câu hỏi phản tư, biên dịch chính sách). Có timeout, ngân sách token và USD theo ngày; khi lỗi thì quay về bộ luật cục bộ. Xem [deploy/EC2.md](../../deploy/EC2.md). | Gửi câu hỏi ở CASE-01, xác nhận giao diện ghi **AWS Bedrock · Amazon Nova Pro** và mở được giao dịch trả xưởng. Tua về 10:59 hoặc ẩn đơn rồi hỏi lại. Model chỉ được nhận các nhận định còn thấy. Ở Studio, chọn preset 4 để thấy câu hỏi phòng ngừa do Nova Pro nâng lên. |
| **Amazon Bedrock AgentCore Runtime** | Phương án sau khi KB có truy vấn đúng. Host phần agent nhận câu hỏi và gọi các thao tác chỉ đọc như tính tổng, tìm đích chung, mở chứng từ. Next.js giữ giao diện và điểm vào API. Quyết định cảnh báo thuộc chuyên viên. | Cho hỏi diễn đạt tự do về W201 ngày 06/11. Kiểm tra đúng ví, ngày, chiều tiền, kết quả 4.750.000đ và 19 nguồn. |
| **Kiro** | Dùng trong quá trình phát triển để biến bốn phát hiện audit thành ca kiểm thử và rà thay đổi. | Chạy ca sai ví/ngày, chỉ một nguồn chuyển, thiếu hóa đơn và thiếu một vế trích dẫn. |
| **OpenAI / local** | Các lựa chọn đã có cho Copilot. Dùng `RISK_OPS_PROVIDER=openai` với cấu hình phía server, hoặc `local` để chạy thử từ dữ liệu mock. | Nhãn trên mỗi câu trả lời cho biết provider thực sự phục vụ lượt hỏi. |

Model được chọn qua benchmark trên các ca do đội tự soạn ([evaluation/MODEL_SELECTION.md](../../evaluation/MODEL_SELECTION.md), [evaluation/HYBRID_DECISION_REPORT.md](../../evaluation/HYBRID_DECISION_REPORT.md)). Bước tiếp theo là đo thời gian điều tra và tỷ lệ cảnh báo nhầm với chuyên viên và người dùng thật; bảng **Kết quả đánh giá AI** ở Studio chỉ chứa số liệu đo trên ca kiểm thử do đội tự soạn. Chỉ bổ sung AgentCore nếu đội muốn trình diễn một agent chọn và gọi công cụ.

BTC hướng dẫn tự mô phỏng dữ liệu nghiệp vụ MoMo và công bố thông tin cấp AWS/Kiro trong FAQ. [FAQ MoMo TechDay](https://techday.momo.vn/#faq)

Bedrock cung cấp Converse cho các model hỗ trợ giao diện hội thoại. AgentCore Runtime cung cấp môi trường host agent hoặc công cụ. [Amazon Bedrock Converse](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html) · [Amazon Bedrock AgentCore Runtime](https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/agents-tools-runtime.html)

