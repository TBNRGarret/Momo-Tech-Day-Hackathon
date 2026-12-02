// Pools dev + held-out results of one prompt configuration into a single scored run (larger n for the decision).
//   node evaluation/runner/pool.mjs --name P1 --part RAW:CONFIG ... --out-dir DIR
// CONFIG "-" selects rows without a config field (the original benchmark run).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const args = process.argv.slice(2);
const get = (n) => args[args.indexOf("--" + n) + 1];
const parts = args.flatMap((a, i) => (a === "--part" ? [args[i + 1]] : []));
const outDir = get("out-dir");
mkdirSync(outDir, { recursive: true });
const runId = "pooled-" + get("name");
let models;
const out = [];
for (const p of parts) {
  const [file, cfg] = p.split(":");
  const rows = readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const run = rows.filter((r) => r.type === "run").at(-1);
  models = models ?? run.models;
  for (const r of rows) if (r.runId === run.runId && r.type === "result" && (cfg === "-" ? !r.config : r.config === cfg)) out.push({ ...r, runId, sourceRun: r.runId });
}
const goldens = ["evaluation/datasets/golden_cases.jsonl", "evaluation/datasets/heldout_cases.jsonl"].map((f) => readFileSync(f, "utf8").trim()).join("\n") + "\n";
writeFileSync(join(outDir, "pooled_golden.jsonl"), goldens);
writeFileSync(join(outDir, "pooled_raw.jsonl"), [{ type: "run", runId, models, pooled: parts }, ...out].map((r) => JSON.stringify(r)).join("\n") + "\n");
console.log(`${runId}: ${out.length} rows from ${parts.length} parts`);
