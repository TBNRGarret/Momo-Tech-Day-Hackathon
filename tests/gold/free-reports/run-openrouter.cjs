// Live benchmark only. Never import the scoring module or the answer key here.
const fs = require("node:fs");
const { setTimeout: sleep } = require("node:timers/promises");
const { blindCases } = require("./dataset.cjs");

const actions = {
  reconcile_pair: "đối soát cặp thanh toán áo lớp",
  request_second_receipt: "xin biên nhận áo lớp thứ hai",
  review_warning: "đưa khoản đã chuyển cho chuyên viên xét cảnh báo",
  locate_transfer: "xin thông tin định vị giao dịch bị trình báo",
  clarify_report: "làm rõ lời kể",
};
const uncertainties = {
  duplicate_cause: "nguyên nhân ghi nợ hai lần",
  refund_due: "nghĩa vụ hoàn tiền",
  second_debit: "sự tồn tại lần ghi nợ thứ hai",
  additional_payment: "khoản nạp thêm đã xảy ra",
  recipient_intent: "ý định của chủ ví nhận",
  reported_transfer: "giao dịch cụ thể bị trình báo",
  recipient_wallet: "ví nhận của giao dịch bị trình báo",
  incident_type: "loại sự việc",
};
const instructions = [
  "Bạn hỗ trợ chuyên viên Risk Ops phân loại một trình báo tự do bằng tiếng Việt.",
  "Dùng lời kể, giao dịch được chọn nếu có và sổ đã cung cấp tại thời điểm tiếp nhận.",
  "Chọn một hành động tiếp theo. Dẫn đúng và đủ các giao dịch gốc cần cho hành động đó.",
  "Nếu chưa định vị được giao dịch, trả transactionIds rỗng. Phân biệt lời kể với điều đã xác minh.",
  "Trong unresolved, liệt kê những kết luận liên quan trực tiếp đến trình báo mà chứng cứ chưa đủ để khẳng định.",
  "Mã ví chỉ là định danh. Các mảng là tập hợp, mỗi mã xuất hiện tối đa một lần.",
  "Danh mục hành động: " + JSON.stringify(actions),
  "Danh mục điều chưa thể kết luận: " + JSON.stringify(uncertainties),
].join("\n");
const enumeration = values => ({ type: "string", enum: values });
const arrayOf = values => ({ type: "array", items: enumeration(values) });

async function predict(input, key) {
  const properties = {
    action: enumeration(Object.keys(actions)),
    transactionIds: arrayOf(input.transactions.map(t => t.id)),
    unresolved: arrayOf(Object.keys(uncertainties)),
  };
  const body = {
    model: "openrouter/free",
    messages: [{ role: "system", content: instructions }, { role: "user", content: JSON.stringify(input) }],
    response_format: { type: "json_schema", json_schema: { name: "triage", strict: true, schema: {
      type: "object", properties, required: Object.keys(properties), additionalProperties: false,
    } } },
  };
  const signal = AbortSignal.timeout(45000);
  for (let attempt = 1; attempt <= 2; attempt++) {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST", redirect: "error", signal,
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, reasoning: attempt === 1 ? { effort: "none" } : undefined,
        max_tokens: attempt === 1 ? 900 : 2048 }),
    });
    const data = await response.json();
    if (!response.ok) {
      if (attempt === 1 && response.status === 400 &&
          /reasoning is mandatory|reasoning cannot be disabled/i.test(data.error?.message ?? "")) continue;
      return { error: "HTTP " + response.status, attempt };
    }
    const choice = data.choices?.[0];
    if (choice?.finish_reason === "length" && attempt === 1) continue;
    if (choice?.finish_reason !== "stop" || typeof choice.message?.content !== "string") {
      return { error: "incomplete", model: data.model, attempt };
    }
    let output;
    try { output = JSON.parse(choice.message.content); }
    catch { return { error: "invalid_json", model: data.model, attempt }; }
    // Preserve wrong, missing, extra or duplicated labels for the exact-match scorer.
    return { action: output?.action ?? null, transactionIds: output?.transactionIds ?? null,
      unresolved: output?.unresolved ?? null, model: data.model, attempt };
  }
}

async function main() {
  require("@next/env").loadEnvConfig(process.cwd(), true);
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key || !process.argv[2]) throw new Error("Cần OPENROUTER_API_KEY và đường dẫn lưu dự đoán.");
  const path = process.argv[2];
  fs.writeFileSync(path, "[]\n", { flag: "wx" });
  const rows = [];
  for (const { id, variant, ...input } of blindCases()) {
    const start = Date.now();
    let prediction;
    try { prediction = await predict(input, key); }
    catch (error) { prediction = { error: error.name }; }
    rows.push({ id, variant, action: null, transactionIds: null, unresolved: null,
      ...prediction, elapsedMs: Date.now() - start });
    fs.writeFileSync(path, JSON.stringify(rows, null, 2) + "\n");
    console.log(variant, id, prediction.error || prediction.model);
    // Space requests across the free tier's per-minute quota.
    if (rows.length < 27) await sleep(Math.max(0, 4200 - (Date.now() - start)));
  }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
