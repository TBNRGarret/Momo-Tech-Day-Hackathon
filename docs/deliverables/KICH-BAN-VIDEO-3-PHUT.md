# Cognitive Shield · Video 3 phút

Bản quay không tiếng dài 2:50 (1536 × 864) đi theo đúng các cảnh dưới đây. Chỉ cần thu lời dẫn và ghép. Mốc giờ là thời điểm hình bắt đầu trong bản quay; mỗi đoạn lời dẫn vừa với khoảng hình của cảnh đó khi đọc chậm, rõ.

| Mốc | Hình trên bản quay | Lời dẫn |
|---|---|---|
| 0:00–0:10 | Studio, preset 1: lệnh 50 triệu, câu hỏi trên điện thoại. | Người này đang nghe một cuộc gọi tự xưng công an và sắp chuyển năm mươi triệu đồng. Cảnh báo tĩnh thường bị bấm bỏ qua. |
| 0:10–0:48 | Risk Ops: dòng tiền W101, mở đơn DH-2011; chọn W201, hỏi Copilot, mở một trong 19 giao dịch. | Ở Risk Ops, hai ví W101 và W201 cùng nhận mười hai triệu đồng từ bốn mươi tám người. Nhìn tổng tiền thì giống hệt nhau. Với W101, đơn in áo DH-2011 khớp số tiền, ví nhận và bốn mươi tám chiếc áo: đây là quỹ lớp. Với W201, chuyên viên hỏi Copilot ví nhận bao nhiêu ngày sáu tháng mười một. Câu trả lời là bốn triệu bảy trăm năm mươi nghìn qua mười chín giao dịch, và mở được từng giao dịch gốc. |
| 0:48–1:13 | Chọn 11:19 rồi 11:20, trình báo W408, ghi căn cứ, chọn 15 phút, phê duyệt. | Lúc mười một giờ mười chín chưa có trình báo nào. Đến mười một giờ hai mươi, W408 trình báo bị dụ nạp tiền làm nhiệm vụ, kèm một giao dịch có thật trong sổ. Đủ ba điều kiện, chuyên viên ghi căn cứ riêng, chọn thời hạn mười lăm phút và phê duyệt. |
| 1:13–1:36 | Checkout 11:25: W201 có câu hỏi, đổi sang W101, đổi lại W201, bấm “Dừng để kiểm tra”. | Mười một giờ hai mươi lăm, W900 chuẩn bị chuyển năm triệu. Gửi tới W201, người gửi thấy một câu hỏi và nút dừng để kiểm tra. Cùng lệnh đó gửi tới W101 thì vẫn xác nhận bình thường. Người gửi chọn dừng, tiền chưa chuyển. |
| 1:36–1:48 | Studio, preset 1: chọn “Đúng, tôi đang nghe điện thoại…”, lệnh tạm hoãn. | Quay lại checkout. Người gửi xác nhận đang nghe điện thoại chỉ đạo, nên lệnh được tạm hoãn mười lăm phút. |
| 1:48–2:07 | Preset 4: “Câu hỏi phòng ngừa · AI nâng từ mức 1 lên mức 2”, câu hỏi trên điện thoại. | Ở ca này, bộ luật chỉ thấy lần chuyển đầu tiên nên chỉ nhắc nhẹ. Nova Pro thấy lời dặn giữ bí mật ngay trong lời nhắn, nên thêm một câu hỏi phòng ngừa. AI không được tạm hoãn, không được hạ mức, và không kết luận đây là lừa đảo. |
| 2:07–2:15 | Preset 3: giao dịch người quen, nút “Xác nhận chuyển tiền ngay”. | Giao dịch với người quen đi thẳng, không thêm bước nào. |
| 2:15–2:38 | Cửa sổ “Kết quả đánh giá AI”, cuộn qua hai bảng. | Chúng tôi đo trên ca kiểm thử tự soạn. Số ca lừa đảo nghiêm trọng được hỏi lại tăng từ một lên bảy trên bảy. AI không thêm câu hỏi cho giao dịch hợp lệ nào, và không lệnh chèn nào vượt qua được. Chúng tôi chưa đo với người dùng thật. |
| 2:38–2:50 | Preset 4, câu hỏi phòng ngừa. | Cognitive Shield. Mỗi cảnh báo gắn với một ví, một mốc giờ và một căn cứ mà chuyên viên mở lại được. |

## Ghép video

- Nhập bản quay vào Clipchamp (có sẵn trên Windows) hoặc CapCut, thu lời dẫn theo từng cảnh rồi đặt đúng mốc.
- Nếu một câu dài hơn hình, làm chậm đoạn hình đó (0,8×) hoặc lặp khung hình cuối; đừng nói nhanh hơn.
- Xuất MP4 1080p, tải lên Google Drive và chia sẻ “Bất kỳ ai có đường liên kết – Người xem”. Video không lưu trong repo.

## Quay lại khi cần

Lời dẫn câu hỏi phản tư do Nova Pro viết lại nên có thể khác chữ giữa các lần quay; các nút trả lời luôn giữ nguyên.

1. Chạy bản demo cục bộ chuyển tiếp tới EC2 tại `http://127.0.0.1:3000`.
2. `node docs/deliverables/build/warmup.cjs` và kiểm tra dòng `"online"` có `"escalated":true`. Kết quả được lưu đệm 10 phút; nếu chưa nâng mức, đợi 10 phút rồi chạy lại.
3. `node docs/deliverables/build/record.cjs` ghi `work/video/cognitive-shield-raw.webm` và `work/video/cues.json` (mốc bắt đầu từng cảnh).
