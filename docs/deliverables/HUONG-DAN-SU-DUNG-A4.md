# Cognitive Shield · Hướng dẫn trải nghiệm

**Đội SwinHCMUT** · Nguyễn Văn Thắng · Vũ Lê Hoàng · Nguyễn Nhật Thành

**MoMo Tech Day 2026** · Trợ lý AI, An ninh mạng, Chống lừa đảo. Bản PDF 1 trang: [HUONG-DAN-SU-DUNG-A4.pdf](HUONG-DAN-SU-DUNG-A4.pdf).

**Link sản phẩm:** https://momo-tech-day-hackathon.vercel.app · Bản dự phòng: https://54-210-18-44.sslip.io

**Tài khoản dùng thử:** không cần, không có đăng nhập. Mở bằng Chrome hoặc Edge trên máy tính. Dữ liệu là dữ liệu mô phỏng; quyết định lưu trong trình duyệt và xóa được bằng **Đặt lại phiên mô phỏng**.

**Người dùng chính** · Chuyên viên Risk Ops và người chuyển tiền.

## 1. Điều tra hai ví (Điều tra Risk Ops)

1. Chọn W101 lúc 10:59, rồi W201 tại cùng mốc. Mỗi ví đã nhận 12 triệu đồng từ 48 ví.
2. Quay về W101, chọn 11:09, mở **Đối soát đơn DH-2011**: 11.800.000đ và ví xưởng D101 khớp đơn 48 áo. Bật **Ẩn chứng từ** rồi hỏi Copilot “Có hóa đơn nào xác nhận khoản chi không?”.
3. Chọn W201, hỏi “W201 nhận bao nhiêu ngày 06/11?” và mở một trong 19 giao dịch tạo nên 4.750.000đ. Mở đích D201 để xem W201, W202, W203 cùng chuyển đến.
4. Đổi từ 11:19 sang 11:20: mục **Trình báo của người gửi** hiện lời khai của W408 kèm giao dịch gốc.

## 2. Từ trình báo tới người gửi tiếp theo

Mở lệnh chờ 11:25 ở W201 trước phê duyệt: chỉ có nút xác nhận thông thường. Quay về hồ sơ, chọn **11:20**, đọc ba điều kiện, nhập căn cứ riêng, chọn 15 phút và bấm **Phê duyệt cảnh báo W201**. Mở lại lệnh 11:25: W201 hiện câu hỏi về nạp thêm tiền, W101 vẫn xác nhận thông thường. Chọn **Dừng để kiểm tra** rồi quay về hồ sơ để xem kết quả. Chứng từ đến muộn: chọn 11:23, rồi 11:24 để thu hồi cảnh báo.

## 3. Checkout có trợ lý AI (Mô phỏng chuyển tiền)

- **Preset 1 · Giả danh công an:** chọn “Đúng, tôi đang nghe điện thoại…” để thấy lệnh tạm hoãn 15 phút.
- **Preset 2 · Bẫy việc làm:** trả lời câu hỏi về việc phải nạp thêm.
- **Preset 3 · Người quen:** giao dịch đi thẳng, không thêm bước.
- **Preset 4 · Bạn quen qua mạng:** bộ luật chỉ nhắc nhẹ; Amazon Nova Pro có thể trích dấu hiệu rủi ro ngay trong lời nhắn (ví dụ lời dặn giữ bí mật) và thêm một câu hỏi phòng ngừa, không tạm hoãn và không kết luận là lừa đảo. Bảng bên phải ghi “AI nâng từ mức 1 lên mức 2”. Kết quả AI có thể khác giữa các lần; nếu AI không phản hồi, checkout giữ mức của bộ luật.
- **Kết quả đánh giá AI:** số liệu đo trên ca kiểm thử do đội tự soạn.
