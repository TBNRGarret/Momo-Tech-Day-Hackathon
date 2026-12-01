# Cognitive Shield · Nội dung 10 slide

## 1. Hai ví cùng nhận 12 triệu đồng
48 người gửi cho mỗi ví. Nội dung và phân bố tiền vào giống nhau. Chuyên viên cần xem bằng chứng nào trước khi cảnh báo người chuẩn bị chuyển 5 triệu?
Trợ lý AI · An ninh mạng · Chống lừa đảo. Dữ liệu mô phỏng cho Risk Ops và người chuyển tiền.

## 2. Ba giao dịch, ba câu hỏi
11:09 · Khoản chuyển ra 11,8 triệu trả cho ai?
11:20 · W408 kể gì về khoản chuyển vào 250.000đ?
11:25 · Căn cứ nào áp dụng cho lệnh mới của W900?

## 3. Copilot đưa chuyên viên về sổ gốc
Sổ, chứng từ và trình báo → hồ sơ theo mốc → KB theo ví → câu trả lời kèm mã giao dịch.
Ví dụ ngày 06/11, W201 nhận 4.750.000đ qua 19 giao dịch. Chuyên viên mở được từng khoản. Khi cloud lỗi, ứng dụng hiển thị trạng thái tra cứu tại chỗ.

## 4. W101 · Đơn áo giải thích khoản trả xưởng
11:09 · W101 → D101 · 11.800.000đ.
DH-2011 khớp 48 áo, số tiền và ví nhận. Khi ẩn đơn, khoản chi vẫn có trong sổ và chuyên viên có thể yêu cầu bổ sung chứng từ.

## 5. W201 · Một phút làm thay đổi hồ sơ
11:19 · W201, W202, W203 cùng chuyển đến D201. Chưa có trình báo tại mốc này.
11:20 · W408 kể bị yêu cầu nạp thêm để rút hoa hồng. Biên nhận xác nhận 250.000đ đã đi từ W408 sang W201 lúc 08:37.

## 6. Duyệt cảnh báo cho người gửi tiếp theo
Chuyên viên kiểm tra ba điều kiện: trình báo khớp giao dịch, lời kể thuộc loại bị yêu cầu nạp thêm để rút và dòng tiền độc lập có đích chưa xác minh.
Chuyên viên ghi căn cứ riêng và chọn thời hạn. Demo dùng nhãn đã rà của hồ sơ W408. Phép đo LLM trên lời kể tự do thực hiện riêng.

## 7. W900 vẫn quyết định có chuyển tiền
11:25 · W900 → W201 · 5.000.000đ. Quyết định có hiệu lực mở một câu hỏi trước khi xác nhận. Người gửi có thể dừng hoặc tiếp tục.
Đổi đích sang W101, giữ nguyên số tiền và lời nhắn. W900 thấy bước xác nhận thông thường. Đội chưa đo chi phí cảnh báo nhầm với người dùng thật.

## 8. Chứng từ đến muộn chỉ giải thích cạnh chuyển ra
Hồ sơ đối tác xác minh các điểm thu chuyển về D201. Quan hệ có hiệu lực từ 01/11, Risk Ops tiếp nhận lúc 11:23 ngày 20/11.
Trình báo của W408 vẫn còn. Chuyên viên có thể thu hồi lúc 11:24. Khi đó lệnh 11:25 của W900 về bước xác nhận thông thường.

## 9. Thử phủ định trên 30 lời kể tiếng Việt
Ba nhóm gồm bị yêu cầu nạp thêm, nghi thanh toán trùng và cần làm rõ. Mỗi nhóm 10 câu tự soạn.
Baseline từ khóa đúng 14/30. OpenRouter Free đúng 19/30 trong lượt đo, với 20 đầu ra hợp lệ và 10 câu thiếu đầu ra do một lô HTTP 400. Mẫu số gồm tất cả 30 câu. Chưa có thẩm định độc lập.

## 10. Bằng chứng có phạm vi
Mỗi bằng chứng gắn với một cạnh, một mốc thời gian và một chủ thể. Khoản chuyển ra, khoản bị trình báo và quyết định cảnh báo W900 có thể mang ba nhận định khác nhau trên cùng một ví.
Bước đánh giá tiếp theo: đo thời gian mở đúng nguồn và tỷ lệ cảnh báo nhầm với chuyên viên.
