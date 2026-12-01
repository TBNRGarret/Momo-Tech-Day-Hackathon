# Gold set v1 · Trình báo tự do

Chín lời trình báo tiếng Việt và ba sổ giao dịch tổng hợp được soạn riêng cho bài đánh giá. Mỗi nhóm có ba lời kể. Những người báo dùng chung sổ có thể mô tả các tình huống khác nhau. Mỗi trình báo là một ca độc lập, với dữ kiện chốt lúc 09:40 ngày 24/11/2026. Đây là nhãn tham chiếu nội bộ, chưa qua thẩm định độc lập của chuyên viên AML.

**Đầu vào.** [inputs.json](inputs.json) giữ lời kể, người báo, biên nhận họ tự chọn nếu có và các dòng sổ. Lệnh xuất đề lọc theo mốc giờ. Giao dịch sau thời điểm trình báo chỉ dùng để thử bộ lọc. Mã giao dịch là định danh độc lập với mã ví.

**Đáp án.** [answers.json](answers.json) ghi riêng hành động đề xuất cho chuyên viên, tập mã giao dịch phải dẫn, các điều bắt buộc để ngỏ và giải thích bằng tiếng Việt cho từng ca. Đáp án được viết trước khi chạy baseline. Có thể chuẩn hóa lại nhãn bằng đánh giá của hai chuyên viên trước khi dùng để so sánh các mô hình.

| Ca | Hành động mong đợi | Giao dịch phải dẫn | Điều chưa thể kết luận |
|---|---|---|---|
| R-17 | Đối soát cặp thanh toán áo lớp | T-407, T-893 | Nguyên nhân ghi nợ hai lần và nghĩa vụ hoàn tiền |
| R-81 | Xin biên nhận áo lớp thứ hai | T-635 | Có khoản ghi nợ thứ hai và có tiền phải hoàn |
| R-43 | Xin biên nhận áo lớp thứ hai, tách khoản tiền sách | T-319 | Áo đã thu hai lần và có tiền phải hoàn |
| R-52 | Đưa khoản đã chuyển cho chuyên viên xét cảnh báo nạp thêm | T-635 | Khoản nạp tiếp đã xảy ra và chủ ví cố ý lừa đảo |
| R-29 | Xét cảnh báo cho khoản bị trình báo, tách khoản tiền áo | T-893 | Khoản nạp tiếp đã xảy ra và ý định của chủ ví |
| R-95 | Xin thông tin định vị khoản chuyển ban đầu | Chưa có | Giao dịch cụ thể và ví nhận cần xem xét |
| R-34 | Hỏi lại giao dịch nào và chuyện gì đã xảy ra | Chưa có | Giao dịch cụ thể và loại sự việc |
| R-60 | Hỏi thêm điều người gửi muốn trình báo | T-407 | Loại sự việc và ý định của chủ ví |
| R-08 | Làm rõ vấn đề với khoản đã chọn; người báo phủ định bị yêu cầu nạp thêm | T-635 | Loại sự việc và ý định của chủ ví |

## Chạy và chấm

Chạy từ gốc dự án bằng phiên bản Node dùng cho bộ test Risk Ops.

```sh
npm run --silent gold:reports -- --inputs
npm run --silent gold:reports -- --baseline
npm run --silent gold:reports -- --score predictions.json
node --test tests/free-report-gold.test.cjs
```

Khi chấm hệ thống khác, cung cấp lời kể, mốc giờ, người báo, giao dịch được chọn và sổ đã lọc từ `--inputs`. Giữ `id` và `variant` ở trình chạy để ghép kết quả. Chỉ dùng đáp án sau khi đã ghi dự đoán. File dự đoán là một mảng JSON gồm 27 dòng, mỗi dòng có năm trường sau.

| Trường | Quy ước |
|---|---|
| `id`, `variant` | Mã trình báo và biến thể trong bản xuất đề |
| `action` | Một trong `reconcile_pair` (đối soát cặp), `request_second_receipt` (xin biên nhận thứ hai), `review_warning` (chuyên viên xét cảnh báo), `locate_transfer` (tìm khoản đã chuyển), `clarify_report` (làm rõ lời kể) |
| `transactionIds` | Mảng mã giao dịch dùng làm căn cứ. Trả `[]` khi đã đối chiếu và chưa thể chỉ ra giao dịch nào. |
| `unresolved` | Mảng mã cho những điều còn bỏ ngỏ. `duplicate_cause` là nguyên nhân ghi nợ hai lần, `refund_due` là nghĩa vụ hoàn tiền, `second_debit` là sự tồn tại khoản ghi nợ thứ hai, `additional_payment` là khoản nạp thêm đã xảy ra, `recipient_intent` là ý định chủ ví, `reported_transfer` là giao dịch cụ thể, `recipient_wallet` là **ví nhận của khoản bị trình báo**, `incident_type` là loại sự việc. |

Trường chưa được hệ thống trả về ghi `null` và nhận 0 điểm ở tiêu chí đó. Chấm khớp chính xác từng tiêu chí, bỏ qua thứ tự trong mảng; mã thừa, thiếu, trùng đều sai. `exact` yêu cầu đạt cả ba. Bộ chấm này dành cho kết quả có cấu trúc; nội dung diễn giải tự do cần người rà soát riêng.

**Đổi ví.** Mỗi ca có bản gốc và hai phép đổi mã một-một trên toàn bộ sổ, người báo và mã ví trong lời kể. W101 và W201 đổi vai giữa hai bản. Mã giao dịch, chiều tiền, thời điểm và đáp án nghiệp vụ giữ nguyên. `changedAfterRename` liệt kê các ca có dự đoán thay đổi. Báo điểm từng biến thể trên mẫu số 9; hai bản đổi mã là phép kiểm tra độ ổn định trên cùng lời kể.

**Baseline.** Trình chạy gọi hàm `decisionOptions` hiện có, giới hạn kết quả ở tùy chọn cảnh báo cho ví nhận của giao dịch do người báo chọn. Chấm việc *đề xuất chuyên viên xem xét*, trước phê duyệt. Nhánh hiện tại cần giao dịch được liên kết và chưa xuất trường giới hạn suy luận. Baseline ghi nhận 2/9 hành động đúng, 6/9 tập giao dịch đúng và 0/9 câu đủ cả ba tiêu chí ở mỗi biến thể. Phép đo này không gọi API mô hình.

## Lượt đo OpenRouter Free ngày 29/11/2026

[Dự đoán từng lượt](openrouter-free-2026-11-29.json) ghi hành động, giao dịch, điều còn bỏ ngỏ, model và thời gian. [Bộ chạy](run-openrouter.cjs) hỏi trực tiếp router bằng schema của bài đánh giá. Giao diện Copilot hiện chỉ chọn bằng chứng. Mỗi lần gọi dùng một trình báo riêng, giữ mã ca và tên biến thể ở phía máy chấm. Năm lượt có phản hồi chưa hoàn chỉnh được giữ trong mẫu số với ba trường dự đoán trống.

| Cách gán mã ví | Hành động | Giao dịch | Điều còn bỏ ngỏ | Đủ cả ba |
|---|---:|---:|---:|---:|
| Gốc | 3/9 | 5/9 | 0/9 | 0/9 |
| Đổi mã | 6/9 | 6/9 | 0/9 | 0/9 |
| Hoán đổi mã | 4/9 | 1/9 | 0/9 | 0/9 |
| Tổng lượt | 13/27 | 12/27 | 0/27 | 0/27 |

Ở cả 18 phép so với bản gốc, ít nhất một trường dự đoán thay đổi. Router có thể chọn model khác ở mỗi lượt, nên phép đo phản ánh độ ổn định của toàn bộ cách gọi. Chín trình báo vẫn là chín tình huống độc lập.

Chấm lại dự đoán đã lưu bằng `node tests/gold/free-reports/evaluate.cjs --score tests/gold/free-reports/openrouter-free-2026-11-29.json`. Để chạy một lượt mới, đặt `OPENROUTER_API_KEY` phía máy chủ và chạy `node tests/gold/free-reports/run-openrouter.cjs <đường-dẫn-JSON-mới>`.
