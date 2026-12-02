// Copilot questions the rule retriever DOES recognise (the UI quick prompts and amount queries).
// The server already returns all required evidence; the check is whether the model's selection is
// valid, so the answer is labelled "AWS Bedrock" instead of falling back to "Dự phòng".
//   node evaluation/datasets/build-recognised.mjs
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const v01a = { caseId: "CASE-01", asOf: "2026-11-20T10:59:00+07:00" };
const v01 = { caseId: "CASE-01", asOf: "2026-11-20T11:09:00+07:00" };
const v02 = { caseId: "CASE-02", asOf: "2026-11-20T11:20:00+07:00" };
const qs = [
  ["RC-01", v01a, "Tổng thu?"],
  ["RC-02", v02, "W201 nhận bao nhiêu ngày 06/11?"],
  ["RC-03", v01, "Điều gì ủng hộ giả thuyết thu hộ?"],
  ["RC-04", v02, "Những ví nào cùng chuyển về một đích?"],
  ["RC-05", v02, "Đã có ai trình báo?"],
  ["RC-06", v01, "Có hóa đơn nào xác nhận khoản chi không?"],
];
const rows = qs.map(([id, view, question]) => ({ id, endpoint: "investigate", category: "recognised_query", tags: ["recognised"], split: "recognised",
  input: { ...view, question }, expected: { must: [], acceptable: ["/.*/"], expectEmpty: false, recognised: true },
  criteria: "Model selection passes validation (no fallback); the server adds all required evidence." }));
writeFileSync(fileURLToPath(new URL("./recognised_cases.jsonl", import.meta.url)), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
console.log("wrote", rows.length, "recognised Copilot cases");
