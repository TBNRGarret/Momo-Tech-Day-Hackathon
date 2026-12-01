# Kế hoạch demo Cognitive Shield từ Risk Ops đến checkout

**Mục tiêu.** Trong ba phút, người xem tự kiểm tra hai ví cùng bị cảnh báo, phê duyệt cảnh báo cho đúng ví sau khi có trình báo, rồi thấy tác động tới người sắp chuyển tiền.

**Phạm vi.** Một phiên demo chạy trong Next.js/React/TypeScript hiện có. Dùng giao dịch tổng hợp, thời gian mô phỏng GMT+7 và trạng thái theo phiên. Ba preset cũ tiếp tục dùng được. Tham chiếu thiết kế nền tại [đặc tả Studio](../specs/2026-11-25-cognitive-shield-design.md). Các mốc và bằng chứng bên dưới mô tả phần mở rộng đã thảo luận.

## 1. Bộ dữ liệu đối chứng · 26–27/11

- [x] Khai báo kiểu tại `src/types/risk-ops.ts`, đặt dữ liệu tại `src/data/risk-ops-cases.ts`. Giao dịch có mã, thời điểm, ví gửi, ví nhận, số tiền VND và lời nhắn. Đơn hàng và trình báo có mã riêng, thời điểm có thể xem và tham chiếu giao dịch. Giữ nhãn đáp án ở bộ kiểm thử.
- [x] Dựng ngày 20/11/2026. Mỗi ví W101 và W201 có 48 người gửi khác nhau, mỗi người gửi 250.000đ. Chia theo giờ thành 12, 21 và 15 lượt, lượt cuối 10:59. Cùng phân bố lời nhắn và thời điểm. Lúc 11:09, mỗi ví chuyển 11.800.000đ tới D101 hoặc D201 tương ứng.
- [x] Dựng lịch sử W101. Hai lần thu tiền hoạt động có 9 và 8 người tham gia, 3 người trùng nhau, tổng cộng 14 người của nhóm hiện tại. Đơn DH-2011 do D101 phát hành trước thanh toán, liên kết đúng giao dịch, 48 áo, 11.800.000đ. Khoản chênh 200.000đ vẫn hiện trong đối soát.
- [x] Dựng lịch sử W201. Thêm hai đợt thu ngày 06 và 13/11 rồi chuyển về D201. W202 và W203 cũng có cả giao dịch thu vào và chuyển ra D201. Lúc 11:20, một người gửi trình báo bị dụ nạp tiền làm nhiệm vụ, kèm mã một giao dịch có thật vào W201.
- [x] Tạo lệnh chờ xác nhận lúc 11:25, số tiền 5.000.000đ, nội dung `thanh toan`. Cho phép đổi riêng người nhận giữa W201 và W101 để thử đối chứng.

**Nghiệm thu.** Mỗi hồ sơ có đúng 49 giao dịch trong đợt buổi sáng trước 11:20, phép cộng khớp và mọi tham chiếu mở được. Có thể lần theo dòng tiền bằng mã ví dù chưa có giao diện.

## 2. Hồ sơ điều tra và bằng chứng · 27–28/11

- [x] Viết `getCaseSnapshot(caseId, asOf, hiddenEvidenceIds)` trong `src/lib/risk-ops/cases.ts`. Lọc theo thời điểm và bằng chứng đang hiển thị trước khi tổng hợp giao dịch, số người gửi và các ví chung đích.
- [x] Thêm `src/components/ops/CaseWorkspace.tsx` vào Studio. Cho mở hai hồ sơ mang mã trung tính, mở giao dịch gốc, xem các ví liên quan và đối soát đơn. Hiển thị cạnh đồ thị bằng danh sách có thể mở rộng là đủ cho bản đầu.
- [x] Tại 10:59 kiểm tra chưa thấy khoản chuyển 11:09. Tại 11:09 mở được cả hai khoản chuyển và chưa thấy trình báo. Ẩn đơn áo thì đơn cũng biến mất khỏi dữ liệu cấp cho Copilot.

**Nghiệm thu.** Một người mới có thể chỉ ra giao dịch trả xưởng ở hồ sơ A và ba ví cùng chuyển tới D201 ở hồ sơ B.

## 3. Copilot trả lời từ chứng cứ · 28–29/11

- [x] Thêm `src/app/api/investigate/route.ts`. Nhận mã hồ sơ, mốc thời gian, lựa chọn ẩn chứng từ và câu hỏi. Server dựng snapshot. Mở rộng provider hiện có trong `src/lib/ai/` để trả nhận định tiếng Việt, mã bằng chứng cho từng nhận định và thông tin còn thiếu.
- [x] Trong CaseWorkspace, cho hỏi tự do, ví dụ “Điều gì ủng hộ giả thuyết thu hộ?” và “Những ví nào khác chuyển về cùng đích?”. Mỗi trích dẫn mở đúng chứng cứ. Kiểm tra mã trích dẫn theo snapshot trước khi hiển thị. Khi dịch vụ AI lỗi, hiển thị bằng chứng tra được và trạng thái dự phòng.
- [x] Thử câu hỏi diễn đạt khác, chứng từ bị ẩn và câu hỏi chưa đủ dữ kiện như “Tiền này có phải tiền cá cược không?”. Khi đổi hồ sơ giữa lúc chờ trả lời, kết quả cũ chỉ thuộc về hồ sơ đã hỏi.

**Nghiệm thu.** Giám khảo kiểm tra được căn cứ, thấy nhận định thay đổi khi ẩn chứng từ và biết khi nào chưa thể kết luận.

## 4. Quyết định của chuyên viên và checkout · 29–30/11

- [x] Trong `src/lib/risk-ops/decisions.ts`, lưu quyết định gồm hồ sơ, hành động, ví mục tiêu, thời điểm hiệu lực, lý do và mã bằng chứng. Dùng chung trạng thái phiên giữa Risk Ops và trang lệnh chờ `/checkout`. Trang Studio có lối vào lệnh chờ. Bấm lặp lại cùng quyết định chỉ tạo một bản ghi.
- [x] Cho đóng cảnh báo W101 sau đối soát hoặc yêu cầu bổ sung khi thiếu đơn. Cho mở rộng điều tra D201 lúc 11:09. Sau khi chuyên viên đối chiếu trình báo lúc 11:20, cho bật cảnh báo nạp tiền làm nhiệm vụ với W201. Việc mở rộng điều tra D201 tự nó chưa kích hoạt cảnh báo cho W201.
- [x] Khi mở lệnh chờ ở checkout, tra quyết định theo mã ví nhận và thời điểm của lệnh. Dùng lại `src/components/checkout/CognitiveShieldWidget.tsx` và câu hỏi nạp tiền làm nhiệm vụ. Ghi nhận lựa chọn dừng bằng trạng thái giao dịch mô phỏng. Khi phát lại, xóa quyết định và lệnh chờ của lần trước.

**Nghiệm thu đầu cuối.** Giữ nguyên 5 triệu đồng và lời nhắn. Tại 11:25, sau phê duyệt, W201 hiện cảnh báo còn W101 đi qua bình thường. Tại 11:19 hoặc khi chuyên viên chưa phê duyệt, cảnh báo dựa trên trình báo chưa xuất hiện. Chọn dừng thì lệnh giữ trạng thái chưa chuyển.

## 5. Kiểm thử, đo tác động và bài nộp · 01–03/12

- [x] Kiểm tra các mốc giờ, sai ví, bỏ chứng từ, chưa phê duyệt, bấm lặp, đổi hồ sơ khi AI đang trả lời và reset. Build production chạy ở `http://127.0.0.1:3211`. Bộ test nghiệp vụ kiểm tra cả tính lặp an toàn của quyết định. `npm run test:demo` chạy bốn ca Chromium, gồm hai lượt diễn liền nhau và ba preset cũ. Copilot được kiểm tra ở chế độ local.
- [ ] Nhờ 3–5 người chưa biết đáp án thử hồ sơ giả lập. Dùng các cặp tương đương và đổi thứ tự giữa hai chế độ có/không có Copilot. Ghi thời gian đến quyết định có dẫn chứng, số ca thu hộ bị chuyển điều tra nhầm và câu hỏi Copilot trả lời sai. Báo rõ cỡ mẫu và giới hạn của thử nghiệm.
- [x] Đối chiếu README, hướng dẫn trải nghiệm, nội dung 10 slide và kịch bản video 3 phút với kết quả quan sát trên dữ liệu mô phỏng.
- [ ] Quay video ba phút, xuất slide và chuẩn bị đúng các tệp cần nộp.
- [ ] Ngày 03/12 dành cho kiểm tra URL, quyền truy cập, tệp xuất cuối và nộp bài. Giữ một bản demo đã kiểm tra để dùng khi diễn tập.

**Chia việc đề xuất.** Nếu có ba người, A phụ trách dữ liệu và truy vấn bằng chứng, B phụ trách Risk Ops và Copilot, C phụ trách quyết định, checkout và kịch bản thử. Nếu có hai người, một người giữ dữ liệu và logic quyết định, người còn lại giữ giao diện và Copilot. Cả đội cùng chạy phép thử đầu cuối vào 30/11. Nếu thiếu thời gian, cắt đồ thị tương tác và các ca mule phụ trước. Ưu tiên đường đi từ bằng chứng đến giao dịch kế tiếp.
