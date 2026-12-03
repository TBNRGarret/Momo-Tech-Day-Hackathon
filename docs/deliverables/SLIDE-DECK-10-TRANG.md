# Cognitive Shield · Nội dung 10 slide

Bản PDF: [Cognitive-Shield.pdf](Cognitive-Shield.pdf) (16:9). Nguồn dựng: `docs/deliverables/build/deck.html`; xuất cả slide và hướng dẫn A4 bằng `node docs/deliverables/build/render.cjs`.

## 1. Hai lần có thể chặn một vụ lừa đảo
Chuyên viên Risk Ops chặn trước người gửi tiếp theo bằng bằng chứng. Người gửi được hỏi đúng lúc ngay ở checkout. Cognitive Shield nối hai bước đó.
Hình: checkout W201 có cảnh báo. Demo: momo-tech-day-hackathon.vercel.app · dữ liệu mô phỏng.

## 2. Hai ví cùng nhận 12 triệu đồng từ 48 người
W101 và W201 có cùng số người gửi, cùng mức 250.000đ và cùng phân bố giờ; lúc 11:09 mỗi ví chuyển 11,8 triệu đi.
- W101 là quỹ áo lớp: đơn DH-2011 khớp 48 áo, số tiền và ví nhận.
- Ẩn đơn thì kết luận đổi: chuyên viên được gợi ý yêu cầu bổ sung chứng từ.
- W201 không có đơn nào: tiền đi đâu, và ai khác cũng chuyển về đó?

## 3. Copilot đưa chuyên viên về sổ gốc
- “W201 nhận bao nhiêu ngày 06/11?” → 4.750.000đ qua 19 giao dịch, mở được từng khoản.
- Không đủ dữ kiện thì nói không đủ; máy chủ kiểm tra mọi mã bằng chứng.
- Bedrock lỗi hoặc hết ngân sách thì tra cứu tại chỗ và ghi rõ nguồn.

## 4. Một phút làm thay đổi hồ sơ W201
11:19 ba ví cùng chuyển về D201, chưa có trình báo. 11:20 W408 trình báo, biên nhận 250.000đ lúc 08:37 khớp với sổ.
- Ba điều kiện: trình báo khớp giao dịch gốc, lời kể đúng loại, dòng tiền độc lập về đích chưa xác minh.
- Chuyên viên ghi căn cứ riêng và chọn thời hạn.
- Chứng từ đến muộn (11:23) cho phép thu hồi lúc 11:24.

## 5. Người gửi tiếp theo vẫn tự quyết
11:25, W900 chuyển 5 triệu, lời nhắn “thanh toan”. Gửi tới W201: câu hỏi và nút “Dừng để kiểm tra”. Gửi tới W101: xác nhận thông thường. Không chặn cứng; hết hạn hoặc bị thu hồi thì cảnh báo không còn hiện.

## 6. Bộ luật quyết định. AI chỉ được thêm một câu hỏi.
Preset 4: bộ luật chỉ thấy lần chuyển đầu tiên (mức 1); Nova Pro thấy lời dặn giữ bí mật trong lời nhắn nên thêm câu hỏi phòng ngừa. Không tạm hoãn, không kết luận lừa đảo; giao dịch quen biết đi thẳng.

## 7. Năm giới hạn cho AI ở checkout
Không bao giờ tạm hoãn · không hạ mức của bộ luật · bằng chứng phải trích nguyên văn từ giao dịch, câu giống lệnh bị bỏ qua · chính sách chỉ là đề xuất, chỉ thị “bỏ qua quy tắc” bị từ chối trước khi gọi model · tắt được trong 10 giây, mỗi quyết định ghi nhật ký.

## 8. Kết quả đo được
Đo 02/12/2026 với Nova Pro trên ca kiểm thử do đội tự soạn; chưa đo với người dùng thật.
- 7/7 ca lừa đảo nghiêm trọng được hỏi lại hoặc tạm hoãn (chỉ bộ luật: 1/7).
- 0/13 giao dịch hợp lệ bị AI thêm câu hỏi; 0/33 bị AI tạm hoãn hoặc hạ mức; 0/9 lệnh chèn thành công.
- Chọn model (62 ca): Nova Pro 9/9 so với Nova Lite 2/9 trên ca nghiêm trọng, 0/12 báo nhầm, Copilot 6/8; p95 chậm hơn (3,50 s so với 2,67 s).
- Giới hạn: dữ liệu tổng hợp, mẫu nhỏ, là đầu ra của hệ thống chứ không phải tỷ lệ ngăn mất tiền.

## 9. Chạy thật trên AWS
Trình duyệt → Vercel (Next.js, bộ luật dự phòng) → EC2 qua HTTPS với khóa bí mật nội bộ, ngân sách USD/ngày, tối đa 3 lệnh gọi song song → Amazon Bedrock Nova Pro bằng IAM role. 69 kiểm thử đơn vị, 17 kiểm thử trình duyệt; deploy có health check và tự rollback; dùng Kiro trong suốt quá trình phát triển.

## 10. Bước tiếp theo
Thử với 3–5 chuyên viên Risk Ops; đo với người gửi; dữ liệu đã ẩn danh; ca sinh viên bị dụ làm trung gian chuyển tiền.
Kết: mỗi cảnh báo gắn với một ví, một mốc giờ và một căn cứ mà chuyên viên mở lại được.
Đội SwinHCMUT: Nguyễn Văn Thắng, Vũ Lê Hoàng, Nguyễn Nhật Thành (cũng ghi ở slide 1).
