# Cognitive Shield Studio — MoMo Tech Day 2026

> **Đề bài:** Imagine the Future Workspace (Human Centered. AI Powered)  
> **Ba chủ đề dự thi** · Trợ lý AI, An ninh mạng, Chống lừa đảo  
> **Người dùng chính** · Chuyên viên Risk Ops và người chuyển tiền  
> **Đội SwinHCMUT** · Nguyễn Văn Thắng · Vũ Lê Hoàng · Nguyễn Nhật Thành

## 1. Trải nghiệm sản phẩm

Mở `/risk-ops` để so sánh hai hồ sơ, thay đổi mốc giờ và hỏi Copilot. Mở `/` để thử cảnh báo trước khi chuyển tiền bằng một trong bốn preset (preset 4 cần Bedrock và cờ leo thang AI để hiện câu hỏi phòng ngừa; không có hai điều kiện này thì giữ mức nhắc nhẹ của bộ luật). Ở CASE-02, chọn 11:20, mở căn cứ của trình báo rồi bấm **Phê duyệt cảnh báo W201**. Mở lệnh 11:25 ở `/checkout` và đổi người nhận giữa W201 và W101. Chỉ W201 đã được phê duyệt mới hiện câu hỏi về nạp thêm tiền. Chọn **Dừng để kiểm tra** rồi quay về Risk Ops để xem kết quả. Quyết định và lựa chọn của người gửi được lưu trong phiên trình duyệt trên cùng địa chỉ demo. **Đặt lại phiên mô phỏng** để diễn lại. Bốn preset tại `/` vẫn chạy độc lập. Không cần tài khoản hay đăng nhập.

## 2. Công nghệ sử dụng & Lõi AI

- **Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Lucide Icons.
- **Backend / API:** Next.js Route Handlers (`/api/investigate`, `/api/evaluate`, `/api/socratic`, `/api/policy`, `/api/health`).
- **AI trong sản phẩm:** Amazon Bedrock (Converse API, `@aws-sdk/client-bedrock-runtime`) với **Amazon Nova Pro** (`us.amazon.nova-pro-v1:0`), chạy trên EC2 bằng IAM role. Model được chọn qua benchmark trong [evaluation/MODEL_SELECTION.md](evaluation/MODEL_SELECTION.md).
- **Hạ tầng:** Vercel (giao diện và API phía trước), AWS EC2 t3.small với Docker và Caddy (HTTPS), Amazon Bedrock.
- **Dự phòng cục bộ** · Khi AI không phản hồi, checkout dùng bộ luật cục bộ và Copilot tra dữ liệu mô phỏng tại chỗ.

### Công cụ AI đã dùng

| Công cụ | Dùng để làm gì |
|---|---|
| **Kiro** (AWS) | Trợ lý lập trình trong suốt quá trình phát triển: viết và rà mã, viết kiểm thử, triển khai EC2, chạy benchmark model, dựng slide và quay video demo. |
| **Amazon Bedrock · Amazon Nova Pro** | Lõi AI của sản phẩm: lập luận rủi ro, đề xuất câu hỏi phòng ngừa, viết lại câu hỏi phản tư, biên dịch chỉ thị chính sách, chọn bằng chứng cho Copilot. |
| Amazon Nova Lite, Micro, Nova 2 Lite | Chỉ dùng để so sánh trong benchmark chọn model. |
| OpenRouter (model miễn phí) | Phép thử phân loại 30 lời kể tự do (`tests/gold/free-reports/`); không dùng trong bản demo. |

---

## 3. Hướng dẫn cài đặt & Chạy ứng dụng

### 3.1. Cài đặt thư viện
```bash
npm install
# hoặc
pnpm install
```

### 3.2. AWS Bedrock (Amazon Nova)
Demo chính thức: https://momo-tech-day-hackathon.vercel.app. Bản dự phòng: https://54-210-18-44.sslip.io.

Máy chủ Vercel chuyển tiếp bốn route AI (`/api/evaluate`, `/api/socratic`, `/api/policy`, `/api/investigate`) qua HTTPS tới EC2, kèm một khóa bí mật chỉ nằm ở phía máy chủ. EC2 gọi `us.amazon.nova-pro-v1:0` qua Converse API bằng IAM role của instance, không cần access key ([lý do chọn model](evaluation/MODEL_SELECTION.md)). Khi EC2 không phản hồi, Vercel trả lời bằng bộ luật cục bộ. Xem [deploy/EC2.md](deploy/EC2.md).

- Bộ luật cục bộ quyết định mức can thiệp và các lựa chọn trả lời ở checkout. Nova viết lập luận, chấm điểm trong khoảng ứng với mức đó, viết lại câu hỏi phản tư, biên dịch chỉ thị chính sách thành AST JSON có danh sách trường cho phép, và chọn bằng chứng cho Copilot.
- **Leo thang AI có kiểm soát** (`AI_ESCALATION_ENABLED=true`, mặc định tắt): khi bộ luật cho mức 0 hoặc 1, Nova chỉ được nâng lên mức 2 (câu hỏi phòng ngừa) nếu đầu ra hợp lệ và có ít nhất một dấu hiệu trích nguyên văn từ nội dung, tên người nhận hoặc thông tin ngân hàng. AI không bao giờ tạm hoãn (mức 3), không hạ mức của bộ luật và không thực hiện, hủy hay sửa giao dịch. Model lỗi, quá thời gian hoặc trả sai thì giữ nguyên mức của bộ luật. Preset 4 minh họa trường hợp này. Xem [src/lib/ai/decision-policy.ts](src/lib/ai/decision-policy.ts) và [báo cáo đánh giá](evaluation/HYBRID_DECISION_REPORT.md).
- Chỉ thị chính sách chỉ tạo **quy tắc đề xuất** (`status: "proposal"`, cần chuyên viên duyệt) và không thay đổi chính sách đang chạy. Chỉ thị có lời yêu cầu bỏ qua hoặc ghi đè quy tắc khác bị từ chối trước khi gọi model.
- Mọi đầu ra của model được kiểm tra theo schema và thử lại một lần nếu sai. Mỗi lần gọi có timeout, có ngân sách token theo ngày và có giới hạn tần suất. Khi có lỗi, hệ thống quay về bộ luật cục bộ, và giao diện ghi rõ nguồn phân tích.

#### Copilot điều tra tại `/risk-ops`

Hai hồ sơ dùng dữ liệu tổng hợp do đội tự tạo để minh họa nghiệp vụ. Mỗi ví có 12 giao dịch sinh hoạt chọn lọc từ 05/10/2023 đến 22/08/2026, trước các sự kiện điều tra. Hai bên dùng cùng lịch và số tiền với các ví đối tác riêng để so sánh công bằng. Ngày giao dịch đầu tiên trong mẫu chỉ cho thấy ví đã hoạt động tại thời điểm đó. Có thể xem năm và mã giao dịch trong mục **Sổ giao dịch → Lịch sử trước hôm nay**.

Copilot dùng `POST /api/investigate` để tra hồ sơ tổng hợp ở đúng thời điểm và theo lựa chọn ẩn chứng từ. Mỗi nhận định có thể mở các bản ghi nguồn. Chọn chế độ bằng `RISK_OPS_PROVIDER` trong `.env.local` hoặc môi trường máy chủ.

| Giá trị | Cấu hình phía máy chủ |
|---|---|
| `openrouter` | Đặt `OPENROUTER_API_KEY` trong `.env.local`. Dùng `OPENROUTER_MODEL=openrouter/free` để định tuyến tự động hoặc `openai/gpt-oss-20b:free` / `openai/gpt-oss-120b:free` để chọn GPT-OSS. Khả dụng tùy nhà cung cấp. |
| `local` | Tra cứu tiếng Việt theo chủ đề và mã bằng chứng, dùng được ngay với dữ liệu mock. |
| `bedrock` (mặc định) | Dùng cấu hình AWS bên trên và model có quyền gọi Converse. |
| `openai` | Đặt `OPENAI_API_KEY` và `OPENAI_MODEL` thành mã model đội được dùng trên Responses API, hỗ trợ đầu ra JSON. |

Khởi động lại server sau khi đổi cấu hình. Chế độ cloud gửi câu hỏi và tập nhận định từ bằng chứng đang hiển thị sang nhà cung cấp đã chọn. Máy chủ tra lại mã trước khi trả kết quả. Khi thiếu cấu hình, bị từ chối quyền, hết thời gian hoặc kết quả không hợp lệ, giao diện hiển thị chế độ dự phòng.

Thử OpenRouter bằng câu **“W201 nhận bao nhiêu ngày 06/11?”** trong CASE-02. Đối chiếu 4.750.000đ và 19 nguồn. Khi dùng được phản hồi, trạng thái ghi OpenRouter cùng tên model do dịch vụ trả về (nếu có). Khi tra tại chỗ, trạng thái ghi Dự phòng. Cấu hình này chỉ áp dụng cho Copilot điều tra.

### 3.3. Chạy môi trường Development
```bash
npm run dev
```
Mở trình duyệt tại: `http://localhost:3000`

### 3.4. Triển khai trực tuyến lên Vercel
1. Đẩy mã nguồn lên GitHub repository.
2. Đăng nhập Vercel và bấm **Add New Project** -> Chọn repository này.
3. Để dùng AI, đặt `AI_UPSTREAM_URL` (địa chỉ EC2) và `AI_UPSTREAM_SECRET` trong **Environment Variables** (Sensitive). Không cần access key AWS; xem [deploy/EC2.md](deploy/EC2.md). Không đặt hai biến này thì bản Vercel chạy bằng bộ luật cục bộ.
4. Bấm **Deploy**.

---

### Chạy lại kiểm thử demo

Bộ kiểm thử mở Chromium với cookie và bộ nhớ trình duyệt mới cho mỗi ca. Riêng ca diễn lại chạy hai lượt trong cùng phiên, dùng nút đặt lại của sản phẩm ở giữa. Chế độ đã kiểm tra là `RISK_OPS_PROVIDER=local`.

```sh
node --test tests/*.test.cjs
npx playwright-core install chromium --only-shell
npm run build
npm run start -- --hostname 127.0.0.1 --port 3211
```

Ở cửa sổ terminal thứ hai, chạy `npm run test:demo`. Có thể đặt `DEMO_BASE_URL` nếu bản demo chạy ở địa chỉ khác. Nút **Kết quả đánh giá AI** ở Studio hiện số liệu đo được trên các ca kiểm thử do đội tự soạn (xem `evaluation/`). Việc đo tác động với người dùng thật còn trong kế hoạch.

## 4. Danh mục tài sản bài nộp (Deliverables Inventory)

Để đánh giá trình báo tự do, dùng [gold set v1 và hướng dẫn chấm](tests/gold/free-reports/README.md). Chín ca có đáp án tách riêng và mỗi ca được kiểm tra với ba cách gán mã ví. Chạy baseline bằng `npm run gold:reports`.

Nội dung để dựng slide, quay video và hướng dẫn trải nghiệm nằm trong `docs/deliverables/`.

1. **Tài liệu hướng dẫn sử dụng (1 trang A4):**  
   `docs/deliverables/HUONG-DAN-SU-DUNG-A4.pdf` (nội dung: `HUONG-DAN-SU-DUNG-A4.md`)
2. **Slide 10 trang:**  
   `docs/deliverables/Cognitive-Shield.pdf` (nội dung: `SLIDE-DECK-10-TRANG.md`, nguồn dựng: `docs/deliverables/build/`)
3. **Kịch bản quay video 3 phút:**  
   `docs/deliverables/KICH-BAN-VIDEO-3-PHUT.md`
4. **Tài liệu đặc tả thiết kế hệ thống:**  
   `docs/superpowers/specs/2026-11-25-cognitive-shield-design.md`
5. **Kế hoạch triển khai kỹ thuật:**  
   `docs/superpowers/plans/2026-11-25-cognitive-shield.md`

---

Biểu tượng ví trong checkout lấy từ [trang chủ MoMo](https://www.momo.vn/) và được lưu cùng bản demo. [Ảnh gốc trên CDN MoMo](https://homepage.momocdn.net/img/momo-amazone-s3-api-241023152559-638652939595693626.png) · [Hướng dẫn nhận diện](https://developers.momo.vn/v3/vi/docs/payment/branding/brand-usage-agreement/).
 
## 5. Danh sách thư viện mã nguồn mở đã dùng

- `next` (Apache-2.0)
- `react`, `react-dom` (MIT)
- `tailwindcss` (MIT)
- `lucide-react` (ISC)
- `@aws-sdk/client-bedrock-runtime` (Apache-2.0)
- `clsx`, `tailwind-merge` (MIT)
- Phông chữ Inter (SIL Open Font License 1.1), tự lưu trong `public/fonts/inter/`
- Công cụ phát triển: `typescript` (Apache-2.0), `postcss`, `autoprefixer` (MIT), `playwright-core` (Apache-2.0, kiểm thử trình duyệt, dựng slide và quay video)

## Phụ lục sơ đồ cho người đọc kỹ thuật

Bộ ba sơ đồ dành cho thuyết trình nằm trong [nội dung 10 slide](docs/deliverables/SLIDE-DECK-10-TRANG.md). Các sơ đồ dưới đây giải thích từng trường hợp. Xem thêm [ghi chú kiến trúc và AWS](docs/deliverables/SO-DO-COGNITIVE-SHIELD.md).

### KB theo từng ví

```mermaid
flowchart LR
  Q["W201 nhận bao nhiêu ngày 06/11?"] --> S["Phạm vi truy vấn<br/>W201 · 06/11 · chiều nhận"]
  S --> F["Lọc sổ trong snapshot<br/>đến đúng mốc chuyên viên được xem"]
  F --> A["Cộng 19 khoản thu<br/>4.750.000đ"]
  A --> C["Trả lời tiếng Việt<br/>mở được 19 giao dịch"]
  S -->|"Phạm vi chưa rõ"| CL["Hỏi lại để làm rõ"]
```

### Chi tiết W101 · đối soát áo lớp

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

### Chi tiết W201 · các nhánh tới D201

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

### Các preset checkout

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
```

### Roadmap · sinh viên bị dụ làm trung gian (chưa triển khai)

```mermaid
flowchart LR
  A["Một người chuyển tiền"] --> B["Sinh viên nhận tiền vào ví lâu năm"]
  B -->|"Được người tuyển dụng yêu cầu chuyển tiếp"| C["Ví nhận kế tiếp"]
  A -->|"Trình báo giao dịch"| O["Risk Ops khớp mã giao dịch"]
  C --> O
  O --> V["Xác minh lời mời việc làm<br/>và hỗ trợ chủ ví nếu bị lợi dụng"]
```



## Phạm vi bằng chứng và cây quyết định

Mỗi chứng từ đi cùng chủ thể hoặc cạnh, nguồn, ID, ngày hiệu lực và thời điểm tiếp nhận. Sổ giao dịch và trình báo gốc dùng giờ ghi nhận làm giờ tiếp nhận khi không có độ trễ riêng. Bản ghi đối soát hộ kinh doanh có hai thời điểm riêng. Tại 11:23, hồ sơ D201 giải thích cạnh chuyển ra; lời khai của W408 vẫn gắn với khoản chuyển vào.

```mermaid
flowchart TD
  T["Hồ sơ tại mốc đang xem"] --> P{"Khoản chi được giải thích?"}
  P --> O["W101 · mở đơn 48 áo hoặc yêu cầu chứng từ"]
  P --> H["W201 · kiểm tra quan hệ đối soát D201"]
  O --> R{"Có trình báo khớp giao dịch?"}
  H --> R
  R -->|Chưa| S["Theo dõi hồ sơ"]
  R -->|Có| C{"Bị yêu cầu nạp thêm để rút?"}
  C -->|Chuyển trùng hoặc chưa rõ| I["Xử lý vụ việc riêng"]
  C -->|Có| G{"Có dòng tiền độc lập về đích chưa xác minh?"}
  G -->|Chưa đủ| I
  G -->|Đủ| A["Chuyên viên ghi căn cứ riêng và thời hạn"]
  A --> V{"Đúng ví, đã duyệt, còn hạn và chưa thu hồi?"}
  V -->|Có| W["Checkout hỏi người gửi, cho dừng hoặc tiếp tục"]
  V -->|Không| N["Xác nhận thông thường"]
```

Các ca mở rộng chưa triển khai trong UI gồm hai giao dịch giống nhau cần hỏi lại người gửi và nhiều lượt trình báo cùng một vụ việc cần gộp. Phép thử phủ định chạy riêng bằng `node --env-file=.env.local tests/gold/negation.cjs --live`; nhãn W408 trong UI là dữ liệu đã rà của kịch bản. [Kết quả 30 câu](tests/gold/negation-results.json).

Để đưa demo lên EC2, xem [hướng dẫn triển khai Ubuntu và HTTPS](deploy/EC2.md). Phiên của từng trình duyệt độc lập. Dùng cùng một trình duyệt cho vai Risk Ops và checkout trong lượt demo.
