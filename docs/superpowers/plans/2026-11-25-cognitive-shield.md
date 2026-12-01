# Cognitive Shield Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Xây dựng ứng dụng web Split-Screen Studio hoàn chỉnh (MoMo Checkout Simulator + Fintech Risk Ops Copilot), tích hợp benchmark 100 kịch bản và chuẩn bị sẵn module cắm nối AWS Bedrock.

**Architecture:** Ứng dụng Next.js App Router (TypeScript + Tailwind CSS) đơn khối, giao diện hai cột Split-Screen thời gian thực. Tầng AI được module hóa qua `AIProvider` trừu tượng: sẵn sàng cắm AWS Bedrock SDK (`@aws-sdk/client-bedrock-runtime`), kèm fallback cục bộ mô phỏng chính xác logic phản tư để chạy mượt mà ngay cả khi chưa có API key.

**Tech Stack:** Next.js 14/15, TypeScript, Tailwind CSS, Lucide Icons, `@aws-sdk/client-bedrock-runtime` (stubs), Vercel deployment ready.

**Spec:** [docs/superpowers/specs/2026-11-25-cognitive-shield-design.md](file:///d:/MoMoTechDay/docs/superpowers/specs/2026-11-25-cognitive-shield-design.md)

## Global Constraints

- **Design System:** Tuân thủ Impeccable Operate Mode — màu chủ đạo MoMo Magenta (`#a50064`), Slate/Obsidian Dark Workbench (`#090d16`, `#0f172a`, `#1e293b`), không dùng emoji làm icon, dùng số dạng bảng (`tabular-nums`).
- **Tốc độ phản hồi:** Mọi thao tác kịch bản và chuyển trạng thái phải phản hồi ngay lập tức (<100ms trên client, <1.5s nếu gọi API).
- **Tính tự quản:** Người dùng luôn có nút Bypass có điều kiện để không vi phạm nguyên tắc tôn trọng quyền tự quyết của người dùng tài chính.
- **Không phụ thuộc môi trường:** Chạy được độc lập trên Vercel hoặc local server mà không cần cấu hình phức tạp.

## Review Focus

- Giao dịch sạch (Kịch bản 3) tuyệt đối không được kích hoạt câu hỏi phản tư hoặc tạo thêm giây ma sát nào.
- Trả lời xác nhận bị thao túng ở Socratic Inquiry phải nâng cấp trạng thái lên Level 3 (Adaptive Hold 15 phút).
- Bấm "Áp dụng Policy" phải lập tức biên dịch và cập nhật kết quả đánh giá trên màn hình Checkout bên trái.
- Nút "Chạy Benchmark" phải hoàn tất diễn hoạt trong vòng 2–3 giây, hiển thị đầy đủ bảng đối sánh 3 Baseline.
- Module AI Core phải có cấu trúc adapter rõ ràng để người dùng chỉ cần điền credential AWS Bedrock là kích hoạt được ngay.

---

### Task 1: Project Scaffolding & Design System Tokens

**Files:**
- Create: `package.json`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.js`, `next.config.js`
- Create: `src/app/globals.css`, `src/app/layout.tsx`

**Interfaces:**
- Produces: Base styling, font typography, Tailwind utility classes for MoMo & Slate palettes.

- [ ] **Step 1: Khởi tạo package.json với các dependency cần thiết**
- [ ] **Step 2: Cấu hình Tailwind CSS và Design Tokens theo chuẩn Impeccable**
- [ ] **Step 3: Tạo Root Layout và Global CSS**

---

### Task 2: Data Models & Scenarios Database

**Files:**
- Create: `src/types/index.ts`
- Create: `src/data/presets.ts`
- Create: `src/data/benchmark-dataset.ts`

**Interfaces:**
- Produces: `TransactionPayload`, `InterventionLevel`, `SocraticInquiry`, `ReasoningTrace`, `BenchmarkResult`, `PRESET_SCENARIOS`, `BENCHMARK_100_SCENARIOS`.

- [ ] **Step 1: Khai báo types và interfaces chuẩn cho toàn bộ hệ thống**
- [ ] **Step 2: Xây dựng dữ liệu mẫu cho 3 Preset kịch bản (Công an, Việc làm, Người quen)**
- [ ] **Step 3: Xây dựng bộ dataset 100 kịch bản thử nghiệm cho Benchmark Suite**

---

### Task 3: AI Provider Architecture & Bedrock Adapter Stub

**Files:**
- Create: `src/lib/ai/types.ts`
- Create: `src/lib/ai/bedrock-client.ts`
- Create: `src/lib/ai/heuristic-fallback.ts`
- Create: `src/lib/ai/index.ts`
- Create: `.env.example`

**Interfaces:**
- Produces: `evaluateCoercionRisk()`, `generateSocraticInquiry()`, `compileNaturalLanguagePolicy()`.

- [ ] **Step 1: Định nghĩa interface trừu tượng cho AI Provider**
- [ ] **Step 2: Viết khung AWS Bedrock Client sẵn sàng cắm Model ID (Claude 3.5 Haiku/Sonnet)**
- [ ] **Step 3: Viết bộ Heuristic Fallback Engine hoạt động hoàn hảo 100% khi chưa có AWS key**
- [ ] **Step 4: Tạo file .env.example hướng dẫn cấu hình AWS credentials**

---

### Task 4: API Routes (Backend Endpoints)

**Files:**
- Create: `src/app/api/evaluate/route.ts`
- Create: `src/app/api/socratic/route.ts`
- Create: `src/app/api/policy/route.ts`
- Create: `src/app/api/benchmark/route.ts`

**Interfaces:**
- Consumes: `src/lib/ai/index.ts`, `src/data/benchmark-dataset.ts`
- Produces: REST endpoints cho Client tương tác.

- [ ] **Step 1: Triển khai endpoint `/api/evaluate`**
- [ ] **Step 2: Triển khai endpoint `/api/socratic`**
- [ ] **Step 3: Triển khai endpoint `/api/policy`**
- [ ] **Step 4: Triển khai endpoint `/api/benchmark`**

---

### Task 5: Mobile Payment Simulator & Cognitive Shield Component (Left Pane)

**Files:**
- Create: `src/components/checkout/MobilePhoneFrame.tsx`
- Create: `src/components/checkout/TransactionDetails.tsx`
- Create: `src/components/checkout/CognitiveShieldWidget.tsx`
- Create: `src/components/checkout/SocraticChallenge.tsx`

**Interfaces:**
- Consumes: `TransactionPayload`, `InterventionLevel`, `SocraticInquiry`
- Produces: Trải nghiệm thanh toán di động MoMo tương tác thời gian thực.

- [ ] **Step 1: Xây dựng khung điện thoại iOS/Android chuẩn tỉ lệ**
- [ ] **Step 2: Xây dựng thẻ chi tiết thanh toán MoMo Checkout**
- [ ] **Step 3: Xây dựng Cognitive Shield Widget và Socratic Challenge tương tác**

---

### Task 6: Risk Operations AI Copilot Workspace Component (Right Pane)

**Files:**
- Create: `src/components/ops/RiskOpsConsole.tsx`
- Create: `src/components/ops/TelemetryGrid.tsx`
- Create: `src/components/ops/ReasoningTraceView.tsx`
- Create: `src/components/ops/PolicyEditor.tsx`

**Interfaces:**
- Consumes: Telemetry metrics, reasoning trace, policy logic
- Produces: Bảng điều khiển vận hành rủi ro cho chuyên viên Fintech.

- [ ] **Step 1: Xây dựng Telemetry Grid (Coercion Score, Intervention Level, Friction Delta)**
- [ ] **Step 2: Xây dựng màn hình AI Reasoning Trace hiển thị chuỗi lập luận**
- [ ] **Step 3: Xây dựng Natural Language Policy Compiler Box**

---

### Task 7: Split-Screen Studio Page & Benchmark Modal

**Files:**
- Create: `src/app/page.tsx`
- Create: `src/components/studio/TopScenarioBar.tsx`
- Create: `src/components/studio/BenchmarkModal.tsx`

**Interfaces:**
- Integrates: Left Pane, Right Pane, Top Controls, Benchmark Runner.

- [ ] **Step 1: Xây dựng thanh công cụ Preset trên cùng (1-Click Switchers)**
- [ ] **Step 2: Ghép nối State hai chiều giữa Checkout và Risk Ops trong `src/app/page.tsx`**
- [ ] **Step 3: Xây dựng Benchmark Comparative Modal đối sánh 3 Baseline**

---

### Task 8: Tech Day Deliverables & Submission Assets

**Files:**
- Create: `docs/deliverables/HUONG-DAN-SU-DUNG-A4.md` (Tài liệu 1 trang A4)
- Create: `docs/deliverables/SLIDE-DECK-10-TRANG.md` (Slide thuyết trình chung kết)
- Create: `docs/deliverables/KICH-BAN-VIDEO-3-PHUT.md` (Kịch bản quay video demo)
- Create: `README.md` (Hướng dẫn cài đặt, công nghệ sử dụng, danh sách tài sản mã nguồn mở)

- [ ] **Step 1: Viết tài liệu hướng dẫn sử dụng 1 trang A4 chuẩn format nộp bài**
- [ ] **Step 2: Viết nội dung 10 trang slide thuyết trình chung kết**
- [ ] **Step 3: Viết kịch bản video demo 3 phút chi tiết từng giây**
- [ ] **Step 4: Hoàn thiện README.md chuẩn bị đóng gói file .zip**
