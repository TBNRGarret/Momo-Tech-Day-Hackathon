import type {
  AmountVariant, CaseWalletId, PaymentRequest, PendingTransfer, RiskOpsCase, RiskOpsTransaction, RiskOpsWallet,
} from "../types/risk-ops";

// Dữ liệu tổng hợp. Tất cả thời điểm dùng giờ Việt Nam, tất cả số tiền dùng VND.
const demoDay = "2026-11-20";
const pendingSender = "W900";
const reportedStatement = "Tôi được yêu cầu chuyển 250.000đ để làm nhiệm vụ nhận hoa hồng. Sau đó họ yêu cầu nạp thêm mới cho rút tiền.";
const twoDigits = (n: number) => String(n).padStart(2, "0");

function walletRange(first: number, count: number): string[] {
  return Array.from({ length: count }, (_, index) => "W" + (first + index));
}

function transfer(
  day: string, time: string, fromWalletId: string, toWalletId: string, amountVnd: number, memo: string,
): RiskOpsTransaction {
  return {
    id: ["TX", day.replace(/-/g, ""), time.replace(":", ""), fromWalletId, toWalletId].join("-"),
    occurredAt: day + "T" + time + ":00+07:00",
    fromWalletId, toWalletId, amountVnd, memo,
  };
}

const classSenders = [...walletRange(301, 46), "W115", "W128"];
const otherSenders = walletRange(401, 48);

// Cùng lịch mẫu cho hai hồ sơ đối chứng, mỗi ví có nhóm đối tác riêng.
// Đây là các lần chuyển được chọn, không phải sao kê liên tục hay ngày mở ví.
function sampledHistory(walletId: CaseWalletId, peer: string, roommate: string): RiskOpsTransaction[] {
  return [
    transfer("2023-10-05", "12:18", peer, walletId, 55_000, "chia tien com"),
    transfer("2023-12-16", "19:41", walletId, peer, 90_000, "ve xem phim"),
    transfer("2024-03-02", "08:35", roommate, walletId, 320_000, "tien dien thang 2"),
    transfer("2024-07-12", "12:51", walletId, peer, 65_000, "an trua"),
    transfer("2024-11-23", "20:14", peer, walletId, 120_000, "chia tien an"),
    transfer("2025-02-08", "09:22", walletId, roommate, 185_000, "tien mang"),
    transfer("2025-06-15", "17:46", roommate, walletId, 270_000, "tien nuoc"),
    transfer("2025-10-04", "13:10", walletId, peer, 110_000, "dat san"),
    transfer("2026-01-19", "18:05", peer, walletId, 95_000, "tien an"),
    transfer("2026-04-11", "07:52", walletId, roommate, 210_000, "tien mang"),
    transfer("2026-06-27", "21:08", roommate, walletId, 340_000, "chia tien dien"),
    transfer("2026-08-22", "12:38", walletId, peer, 75_000, "com trua"),
  ];
}

// Mỗi nhóm tám khoản có tổng 2 triệu. W408 là người gửi thứ tám.
const variedAmounts = [100_000, 300_000, 150_000, 500_000, 200_000, 250_000, 250_000, 250_000];

function morningReceipts(walletId: CaseWalletId, senders: string[], variant: AmountVariant): RiskOpsTransaction[] {
  // Một chu kỳ 12 lời nhắn lặp bốn lần cho cả hai hồ sơ.
  const memos = ["ao lop", "ck", "", "size L", "ao lop", "", "ck", "ao lop", "size M", "", "ck", "ao lop"];
  const rows: RiskOpsTransaction[] = [];
  for (const [hour, count] of [[8, 12], [9, 21], [10, 15]]) {
    for (let i = 0; i < count; i++) {
      const minute = Math.floor(i * 59 / (count - 1));
      const time = twoDigits(hour) + ":" + twoDigits(minute);
      const index = rows.length;
      const amount = variant === "varied" ? variedAmounts[index % variedAmounts.length] : 250_000;
      rows.push(transfer(demoDay, time, senders[index], walletId, amount, memos[index % memos.length]));
    }
  }
  return rows;
}

function contributions(
  day: string, walletId: string, senders: string[], amountVnd: number, memo: string,
): RiskOpsTransaction[] {
  return senders.map((sender, i) => transfer(day, "18:" + twoDigits(i * 2), sender, walletId, amountVnd, memo));
}

function priorCollection(day: string, walletId: string, senders: string[]): RiskOpsTransaction[] {
  const incoming = contributions(day, walletId, senders, 250_000, "ck");
  const total = incoming.reduce((sum, t) => sum + t.amountVnd, 0);
  return [...incoming, transfer(day, "19:05", walletId, "D201", total - 50_000, "thanh toan")];
}

const order: PaymentRequest = {
  id: "DH-2011",
  availableAt: "2026-11-20T07:45:00+07:00",
  issuerWalletId: "D101",
  description: "Đơn in áo lớp",
  quantity: 48,
  amountVnd: 11_800_000,
};

// Liên kết chứng từ nằm trên giao dịch khi đã trả tiền. Đơn lúc 07:45 chỉ ghi yêu cầu thanh toán.
const payment = {
  ...transfer(demoDay, "11:09", "W101", "D101", 11_800_000, "thanh toan don 2011"),
  paymentRequestId: order.id,
};
function buildCases(variant: AmountVariant): RiskOpsCase[] {
  const incomingW201 = morningReceipts("W201", otherSenders, variant);
  const reportedTransfer = incomingW201[7];

  return [
    {
      id: "CASE-01",
      walletId: "W101",
      transactions: [
        ...sampledHistory("W101", "W701", "W702"),
        ...contributions("2026-09-18", "W115", classSenders.slice(0, 9), 70_000, "san bong"),
        ...contributions("2026-10-16", "W128", classSenders.slice(6, 14), 120_000, "lien hoan"),
        ...morningReceipts("W101", classSenders, variant),
        payment,
      ],
      paymentRequests: [order],
      reports: [],
    },
    {
      id: "CASE-02",
      walletId: "W201",
      settlements: ["W201", "W202", "W203"].map(subject => ({
        id: "HKD-" + subject + "-D201", subject, destination: "D201", scope: "settlement",
        valid_from: "2026-11-01T00:00:00+07:00", known_at: "2026-11-20T11:23:00+07:00",
        source: "Hồ sơ đối tác mô phỏng · Hộ kinh doanh An Bình xác minh điểm thu và tài khoản đối soát",
      })),
      transactions: [
        ...sampledHistory("W201", "W711", "W712"),
        transfer("2026-09-24", "12:10", "W405", "W412", 45_000, "an trua"),
        transfer("2026-10-12", "17:45", "W422", "W431", 60_000, "ck"),
        ...priorCollection("2026-11-06", "W201", [...otherSenders.slice(0, 2), ...walletRange(501, 17)]),
        ...priorCollection("2026-11-13", "W201", [otherSenders[2], ...walletRange(521, 22)]),
        ...priorCollection("2026-11-17", "W202", walletRange(601, 8)),
        ...priorCollection("2026-11-19", "W203", walletRange(621, 11)),
        ...incomingW201,
        transfer(demoDay, "11:09", "W201", "D201", 11_800_000, "thanh toan don 2011"),
      ],
      paymentRequests: [],
      reports: [{
        id: "RP-2011-01",
        availableAt: "2026-11-20T11:20:00+07:00",
        reporterWalletId: reportedTransfer.fromWalletId,
        transactionId: reportedTransfer.id,
        statement: reportedStatement,
        review: { statement: reportedStatement, category: "withdrawal_topup" },
      }],
    },
  ];
}

export const riskOpsCases = buildCases("fixed");
export const casesByAmountVariant = { fixed: riskOpsCases, varied: buildCases("varied") };

/** Hai lựa chọn là hai biến thể của cùng một lệnh chưa ghi sổ. */
export function createPendingTransfer(toWalletId: CaseWalletId = "W201"): PendingTransfer {
  return {
    id: "PT-2011-01",
    status: "pending_confirmation",
    createdAt: "2026-11-20T11:25:00+07:00",
    fromWalletId: pendingSender,
    toWalletId,
    amountVnd: 5_000_000,
    memo: "thanh toan",
  };
}

const walletIds = new Set([pendingSender]);
for (const c of riskOpsCases) {
  for (const t of c.transactions) {
    walletIds.add(t.fromWalletId);
    walletIds.add(t.toWalletId);
  }
}
export const riskOpsWallets: RiskOpsWallet[] = Array.from(walletIds).sort().map((id) => ({
  id,
  kind: id === order.issuerWalletId ? "merchant" : "personal",
}));
