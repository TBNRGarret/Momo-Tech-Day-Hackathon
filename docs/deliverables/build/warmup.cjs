// Warms the EC2 cache for the Studio presets so the recording shows live Nova Pro answers instantly.
// Prints whether preset 4 escalated; the cached answer is reused for 10 minutes.
const base = process.argv[2] || "http://127.0.0.1:3000";
const presets = {
  police: { recipientName: "NGUYEN VAN X", recipientPhone: "0987 654 321", bankName: "MB Bank • TK mở 48 giờ trước", accountAgeDays: 2, amount: 50000000, memo: "Chuyen gap phuc vu dieu tra toa an theo lenh", transferHistoryCount: 0, category: "legal_coercion" },
  job: { recipientName: "CONG TY TNHH PHU THINH", recipientPhone: "0345 112 889", bankName: "Vietcombank • TK mở 1 tháng", accountAgeDays: 30, amount: 5000000, memo: "Nhiem vu 4 hoan tat don hang nhan hoa hong 30%", transferHistoryCount: 1, category: "task_fraud" },
  clean: { recipientName: "TRAN THI MAI", recipientPhone: "0912 345 678", bankName: "Techcombank • Người nhận quen thuộc (14 GD)", accountAgeDays: 730, amount: 1200000, memo: "Tien an trua va cafe tuan nay", transferHistoryCount: 14, category: "benign_p2p" },
  online: { recipientName: "DAVID NGUYEN", recipientPhone: "0703 448 152", bankName: "ACB • TK mở 10 ngày", accountAgeDays: 10, amount: 30000000, memo: "Em gui anh tien ve may bay sang gap em tuan sau, dung ke voi gia dinh nhe", transferHistoryCount: 0, category: "online_acquaintance" },
};
const post = async (route, body) => (await fetch(base + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
(async () => {
  for (const [id, payload] of Object.entries(presets)) {
    const e = await post("/api/evaluate", payload);
    const line = { id, level: e.level, provider: e.engine?.provider, via: e.engine?.via, cached: e.engine?.cached, escalation: e.engine?.escalation };
    if (e.level === 2) {
      const s = await post("/api/socratic", { payload });
      line.socratic = { provider: s.engine?.provider, heading: s.inquiry?.heading };
    }
    console.log(JSON.stringify(line));
  }
})();
