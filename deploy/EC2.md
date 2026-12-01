# Đưa bản demo lên EC2

Dùng một máy Ubuntu Server 24.04 trong hạn mức AWS cuộc thi. Bản demo lưu dữ liệu mẫu trong ứng dụng, còn quyết định lưu theo phiên trình duyệt. Giám khảo dùng ngay trong một trình duyệt, không cần đăng nhập hay tạo cơ sở dữ liệu.

1. Trong AWS Console, chọn region được cấp rồi mở **EC2 → Instances**. Dùng máy được cấp nếu có. Nếu BTC cho phép tạo máy, chọn **Launch instances**, Ubuntu 24.04 LTS, loại máy trong hạn mức và đủ RAM để build Next.js. Chọn SSH key pair, bật public IPv4. Security group mở TCP 80 và 443 cho Internet, TCP 22 cho IP của bạn. Giữ file PEM ở máy của bạn.
2. Chọn instance → **Connect → SSH client**. Dùng đúng user và hostname trong lệnh AWS đưa ra. Với Ubuntu, user mặc định thường là ubuntu.
3. Trong DNS của tên miền đội quản lý, tạo bản ghi A cho tên demo trỏ tới public IPv4. Nếu địa chỉ EC2 đổi sau khi dừng/khởi động máy, cập nhật DNS. Tên miền và cổng 80/443 cần truy cập được để Caddy cấp chứng chỉ cho HTTPS. App dùng Web Locks và cookie phiên khi ghi quyết định.
4. Trên Windows, từ thư mục dự án, tạo gói chỉ chứa mã nguồn ứng dụng rồi gửi lên máy. Thay YOUR-KEY.pem và HOST bằng giá trị của đội.

```powershell
tar -czf work/ec2-demo.tgz deploy src public package.json tsconfig.json next-env.d.ts next.config.js tailwind.config.ts postcss.config.js .dockerignore
scp -i YOUR-KEY.pem work/ec2-demo.tgz ubuntu@HOST:~/
ssh -i YOUR-KEY.pem ubuntu@HOST
```

5. Trên EC2, cài Docker rồi chạy hai dịch vụ. Thay demo.example.org bằng tên vừa cấu hình DNS.

```sh
sudo apt-get update
sudo apt-get install -y docker.io docker-compose-v2
sudo systemctl enable --now docker
mkdir -p ~/cognitive-shield
tar -xzf ~/ec2-demo.tgz -C ~/cognitive-shield
cd ~/cognitive-shield/deploy
umask 077
echo 'DEMO_DOMAIN=demo.example.org' > .env
sudo docker compose up -d --build
sudo docker compose ps
```

6. Để dùng OpenRouter, mở file deploy/.env trên EC2 bằng trình soạn thảo và thêm RISK_OPS_PROVIDER=openrouter, OPENROUTER_MODEL=openrouter/free, OPENROUTER_API_KEY với khóa của đội. Chạy lại `sudo docker compose up -d`. Chế độ mặc định là tra cứu cục bộ; nếu nhà cung cấp lỗi, Copilot hiển thị đường dự phòng.
7. Trên điện thoại qua 4G hoặc máy ngoài mạng của đội, mở https://demo.example.org/risk-ops. Chạy cả luồng trước duyệt, sau duyệt và W101 trên **cùng trình duyệt**. Kiểm tra giờ hiệu lực, nguồn dẫn và tải lại. Chỉ sau đó mới thay đường dẫn trong hướng dẫn A4 để nộp. Khi lỗi, xem `sudo docker compose logs --tail=80 web app`. Tránh chia sẻ file .env hay private key.

[SSH vào EC2](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/connect-linux-inst-ssh.html) · [Caddy HTTPS](https://caddyserver.com/docs/quick-starts/https)
