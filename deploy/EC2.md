# Triển khai trên EC2

Máy: `i-07279402adac9cb67` (t3.small, Ubuntu 24.04, us-east-1), IP `54.210.18.44`. App gọi Amazon Bedrock (Nova Pro, đổi bằng `set-model.sh pro|lite`) bằng IAM role `hackathon-bedrock-ec2`, không dùng access key.

## Kiến trúc

- `app`: Next.js standalone, chỉ nghe `127.0.0.1:3000`, chạy read-only, bỏ mọi Linux capability, giới hạn 640 MB RAM.
- `web`: Caddy, là cổng public duy nhất (80/443). Caddy tự xin chứng chỉ HTTPS cho `54-210-18-44.sslip.io`.
- Cả hai dùng `network_mode: host`. Trên máy này chỉ tiến trình dùng mạng host mới lấy được credential của role từ IMDS.
- Log là JSON trên stdout, xoay vòng 3 × 10 MB. Mỗi lần gọi Bedrock ghi model, số token, độ trễ và chi phí ước tính. Prompt không bao giờ được ghi vào log.

## Vercel → EC2 → Bedrock

Demo chính thức là https://momo-tech-day-hackathon.vercel.app. Bản dự phòng là https://54-210-18-44.sslip.io.

- Vercel chỉ chuyển tiếp `/api/evaluate`, `/api/socratic`, `/api/policy` và `/api/investigate` sang EC2. Mỗi request mang header `Authorization: Bearer <AI_UPSTREAM_SECRET>`, timeout 12 s (Copilot 16 s). Caddy không ghi header `Authorization` vào log.
- Request không có header là request public từ bản dự phòng. Request có header sai bị trả về 401.
- Khi EC2 lỗi, quá thời gian hoặc trả 401/5xx, Vercel trả lời bằng bộ luật cục bộ với `fallbackReason: "upstream"`.
- Request thành công có `engine.via: "ec2"` (Copilot: `via: "ec2"`) và header `x-ai-upstream: ec2`. EC2 ghi `api.request` với `source` và `requestId` trùng với header `x-cs-request-id`.

Biến môi trường:

| Nơi | Biến |
|---|---|
| Vercel (Production + Preview, Sensitive) | `AI_UPSTREAM_URL=https://54-210-18-44.sslip.io`, `AI_UPSTREAM_SECRET` |
| EC2 `deploy/.env` | `AI_UPSTREAM_SECRET` (cùng giá trị), cùng các giới hạn bên dưới |

Giới hạn trên EC2:

| Nguồn | Studio | Copilot |
|---|---|---|
| Public (bản dự phòng) | 10 request/phút/IP, tổng 60/phút | 5 request/phút/IP |
| Vercel (theo IP người dùng) | 40 request/phút/IP, tổng 240/phút | 12 request/phút/IP |

Copilot của cả hai nguồn dùng chung tổng 60 request/phút. Ngoài ra còn ngân sách chung 500.000 token/ngày, 250.000 token/giờ và 0,60 USD/ngày (`BEDROCK_DAILY_COST_BUDGET_USD`), tính cả lần thử lại khi model trả sai, và tối đa 3 lệnh gọi Bedrock chạy cùng lúc. Bộ đếm token lưu trên volume `ai_data` nên không mất khi khởi động lại container.

**Đổi khóa bí mật:**
1. Tạo khóa mới (ít nhất 32 ký tự).
2. Cập nhật `AI_UPSTREAM_SECRET` trong `deploy/.env` trên EC2, rồi chạy `sudo docker compose up -d`.
3. Cập nhật biến cùng tên trên Vercel, rồi Redeploy.

Giữa bước 2 và bước 3, Vercel trả lời bằng bộ luật cục bộ.

**Rollback:**
- Vercel: dùng Instant Rollback trong dashboard. Hoặc xóa `AI_UPSTREAM_URL` rồi redeploy để chỉ dùng bộ luật cục bộ.
- EC2: chạy `rollback.sh`, xem mục dưới.

## Leo thang AI có kiểm soát

Luồng quyết định ở checkout (chạy trên EC2, nơi gọi Bedrock):

```
bộ luật → mức R ──┬─ R ≥ 2: giữ R (AI không hạ, không đổi câu hỏi hay tạm hoãn của bộ luật)
                  └─ R ≤ 1: Nova Pro → đầu ra hợp lệ? mức đề xuất ≥ 2? có dấu hiệu trích nguyên văn từ giao dịch?
                              ├─ đủ cả ba và cờ bật: mức 2 (câu hỏi phòng ngừa; đề xuất 3 cũng chỉ thành 2)
                              └─ thiếu một điều kiện, model lỗi/timeout, hoặc cờ tắt: giữ R
```

- Cờ: `AI_ESCALATION_ENABLED=true` trong `deploy/.env`. Giá trị khác hoặc không đặt là tắt. `/api/health` trên EC2 trả `ai.escalation.enabled`.
- Bật/tắt (khởi động lại riêng container `app`, khoảng 10 s, không build lại):

  ```sh
  bash ~/cognitive-shield/deploy/scripts/set-escalation.sh off      # tắt ngay, checkout chỉ theo bộ luật
  bash ~/cognitive-shield/deploy/scripts/set-escalation.sh on
  bash ~/cognitive-shield/deploy/scripts/set-escalation.sh status
  ```

- Khi Vercel phải tự trả lời (EC2 lỗi), checkout luôn theo bộ luật; không có leo thang.
- Mỗi quyết định ghi một dòng log `decision.intervention` gồm `requestId`, `ruleLevel`, `aiRecommendedLevel`, `finalLevel`, `escalated`, `reason`, `signals` (chỉ tên dấu hiệu), `modelId`, `fallbackReason`, `cached`, `escalationEnabled`. Log không chứa nội dung chuyển khoản, tên, số điện thoại hay số tiền.

  ```sh
  cd ~/cognitive-shield/deploy && sudo docker compose logs --no-log-prefix app | grep decision.intervention | tail
  ```

- Nếu cần gỡ cả mã của bản này: `rollback.sh <tag trước>` (xem `releases.log`). Bản trước không có cờ nên checkout theo bộ luật.

## Deploy, rollback, kiểm tra

Chạy từ thư mục gốc repo trên Windows. File key đã nằm trong `.gitignore` (`*.pem`).

```powershell
./deploy/scripts/deploy.ps1 -KeyPath .\hackathon-092.pem
```

Script upload mã nguồn theo danh sách cho phép, rồi build image ngay trên EC2. Máy có ít hơn 2,5 GB RAM thì script tự thêm 2 GB swap. Bản mới chỉ được bật khi health check đạt. Nếu không đạt, script tự quay về bản trước.

Trên EC2:

```sh
bash ~/cognitive-shield/deploy/scripts/rollback.sh          # về bản trước
bash ~/cognitive-shield/deploy/scripts/rollback.sh <tag>    # về một tag cụ thể
cd ~/cognitive-shield/deploy
sudo docker compose exec -T app node scripts/bedrock-smoke.mjs   # IAM role + 1 lệnh Converse từ trong container
sudo docker compose logs --no-log-prefix app | grep bedrock.converse | tail
cat ~/cognitive-shield/releases.log
```

Cấu hình nằm ở `~/cognitive-shield/deploy/.env` (quyền 600, tạo từ `deploy/.env.example`). Script sẽ từ chối deploy nếu file này chứa `AWS_ACCESS_KEY_ID`.

## Truy cập trực tiếp

Security group đã mở TCP 80 và 443. Để kiểm tra app mà không đi qua Caddy, dùng SSH tunnel:

```powershell
ssh -i .\hackathon-092.pem -N -L 3211:127.0.0.1:3000 ubuntu@54.210.18.44   # rồi mở http://127.0.0.1:3211
```
