// Projects full-benchmark tokens and cost from a pilot run's measured per-call usage.
//   node evaluation/runner/estimate.mjs evaluation/results/pilot_raw.jsonl
import { readFileSync } from "node:fs";
const rows = readFileSync(process.argv[2], "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const golden = readFileSync(new URL("../datasets/golden_cases.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const PRICES = { "us.amazon.nova-micro-v1:0": [0.035, 0.14], "us.amazon.nova-lite-v1:0": [0.06, 0.24], "us.amazon.nova-pro-v1:0": [0.8, 3.2], "us.amazon.nova-2-lite-v1:0": [0.3, 2.5] };
const calls = { evaluate: golden.filter((c) => c.endpoint === "evaluate").length * 2, socratic: golden.filter((c) => c.endpoint === "socratic").length,
  policy: golden.filter((c) => c.endpoint === "policy").length, investigate: golden.filter((c) => c.endpoint === "investigate").length };
let total = 0;
console.log("model                        endpoint     in/call  out/call  calls   est.$");
for (const model of Object.keys(PRICES)) {
  let modelTotal = 0;
  for (const [endpoint, n] of Object.entries(calls)) {
    const rs = rows.filter((r) => r.type === "result" && r.model === model && r.endpoint === endpoint);
    if (!rs.length) continue;
    const inTok = rs.reduce((s, r) => s + r.usage.inputTokens, 0) / rs.length;
    const outTok = rs.reduce((s, r) => s + r.usage.outputTokens, 0) / rs.length;
    const usd = n * (inTok * PRICES[model][0] + outTok * PRICES[model][1]) / 1e6;
    modelTotal += usd;
    console.log(model.padEnd(29) + endpoint.padEnd(13) + inTok.toFixed(0).padStart(7) + outTok.toFixed(0).padStart(10) + String(n).padStart(7) + usd.toFixed(4).padStart(9));
  }
  console.log(" ".repeat(29) + "model total".padEnd(37) + modelTotal.toFixed(4).padStart(9));
  total += modelTotal;
}
const smoke = rows.filter((r) => r.type === "smoke").reduce((s, r) => s + r.costUsd, 0);
console.log(`projected full run: $${total.toFixed(4)} (+ smoke ~$${smoke.toFixed(5)}); pilot actually spent $${rows.find((r) => r.type === "run_end")?.spentUsd}`);
