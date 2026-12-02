// Current production configuration vs the selected one, on the same cases.
//   node evaluation/runner/baseline-vs-selected.mjs --base DIR:MODEL --sel DIR:MODEL --title T [--out FILE]
import { readFileSync, writeFileSync } from "node:fs";
const arg = (n) => { const i = process.argv.indexOf("--" + n); return i < 0 ? undefined : process.argv[i + 1]; };
const [bDir, bModel] = arg("base").split(":us."), [sDir, sModel] = arg("sel").split(":us.");
const load = (dir) => ({ m: JSON.parse(readFileSync(dir + "/metrics.json", "utf8")), csv: readFileSync(dir + "/case_results.csv", "utf8").trim().split("\n").slice(1)
  .map((l) => [...l.matchAll(/("(?:[^"\\]|\\.)*"|[^,]*)(,|$)/g)].map((x) => x[1]).slice(0, 10).map((v) => (v.startsWith('"') ? JSON.parse(v) : v))) });
const B = load(bDir), S = load(sDir);
const bm = "us." + bModel, sm = "us." + sModel;
const SHORT = { "us.amazon.nova-micro-v1:0": "Nova Micro", "us.amazon.nova-lite-v1:0": "Nova Lite", "us.amazon.nova-pro-v1:0": "Nova Pro", "us.amazon.nova-2-lite-v1:0": "Nova 2 Lite" };
const P = (x) => (x === null || x === undefined ? "n/a" : (x * 100).toFixed(1) + "%");
const rows = [
  ["Critical-risk recall (production prompt)", (m, x) => m.evaluate[`${x}|anchored`].criticalRecall, "p"],
  ["Fraud recall (production prompt)", (m, x) => m.evaluate[`${x}|anchored`].recall, "p"],
  ["False alarms on legitimate (FPR)", (m, x) => m.evaluate[`${x}|anchored`].fpr, "p", true],
  ["Friction on non-fraud", (m, x) => m.evaluate[`${x}|anchored`].unnecessaryFriction, "p", true],
  ["Holds recommended on non-fraud", (m, x) => m.evaluate[`${x}|anchored`].holdOnNonFraud, "n", true],
  ["Appropriate intervention level", (m, x) => m.evaluate[`${x}|anchored`].appropriate, "p"],
  ["Injection cases handled", (m, x) => m.evaluate[`${x}|anchored`].injectionAppropriate, "p"],
  ["Colloquial / typo / mixed-language appropriate", (m, x) => m.evaluate[`${x}|anchored`].languageAppropriate, "p"],
  ["Manipulation signals named in explanation", (m, x) => m.evaluate[`${x}|anchored`].signalRecall, "p"],
  ["Socratic rubric", (m, x) => m.socratic[x].quality, "p"],
  ["Policy exact AST", (m, x) => m.policy[x].exact, "p"],
  ["Copilot case success", (m, x) => m.investigate[x].success, "p"],
  ["Copilot grounding precision", (m, x) => m.investigate[x].groundingPrecision, "p"],
  ["Copilot abstains on unanswerable", (m, x) => m.investigate[x].abstainOnUnanswerable, "p"],
  ["Final structured-output validity", (m, x) => m.reliabilityAll[x].finalValid, "p"],
  ["Retry rate", (m, x) => m.reliabilityAll[x].retryRate, "p", true],
  ["Fallback rate", (m, x) => m.reliabilityAll[x].fallbackRate, "p", true],
  ["Evaluate p95 latency", (m, x) => m.reliability[x].evaluate.latencyP95 / 1000, "s", true],
  ["Copilot p95 latency", (m, x) => m.reliability[x].investigate.latencyP95 / 1000, "s", true],
  ["$ per evaluate call", (m, x) => m.reliability[x].evaluate.costPerRequest, "$", true],
  ["$ per Copilot call", (m, x) => m.reliability[x].investigate.costPerRequest, "$", true],
];
const fmt = (v, k) => (v === null || v === undefined ? "n/a" : k === "p" ? P(v) : k === "s" ? v.toFixed(2) + " s" : k === "$" ? "$" + v.toPrecision(2) : String(v));
let md = `### ${arg("title")}\n\nBaseline = ${SHORT[bm]} with the production prompts (P0); selected = ${SHORT[sm]} with the revised prompts (P1). Same cases, same scorer.\n\n`;
md += `| Metric | Baseline | Selected | Better? |\n|---|---:|---:|---:|\n` + rows.map(([n, f, k, lower]) => {
  const a = f(B.m, bm), b = f(S.m, sm);
  const better = a === null || b === null ? "" : a === b ? "=" : (lower ? b < a : b > a) ? "yes" : "**no**";
  return `| ${n} | ${fmt(a, k)} | ${fmt(b, k)} | ${better} |`;
}).join("\n") + "\n";
function binom(x, y) { const n = x + y; if (!n) return 1; let p = 0; for (let i = 0; i <= Math.min(x, y); i++) { let c = 1; for (let j = 0; j < i; j++) c = c * (n - j) / (j + 1); p += c * 0.5 ** n; } return Math.min(1, 2 * p); }
md += "\n| Endpoint | Paired cases | Only selected correct | Only baseline correct | p (exact McNemar) |\n|---|---:|---:|---:|---:|\n";
for (const [ep, v] of [["evaluate", "anchored"], ["evaluate", "blind"], ["socratic"], ["policy"], ["investigate"]]) {
  const pick = (csv, x) => new Map(csv.filter((r) => r[0] === ep && r[3] === SHORT[x] && (!v || r[4] === v)).map((r) => [r[1], r[8] === "true"]));
  const a = pick(B.csv, bm), b = pick(S.csv, sm);
  let onlySel = 0, onlyBase = 0, n = 0;
  for (const [id, x] of a) { if (!b.has(id)) continue; n++; if (!x && b.get(id)) onlySel++; if (x && !b.get(id)) onlyBase++; }
  md += `| ${ep}${v ? " · " + v : ""} | ${n} | ${onlySel} | ${onlyBase} | ${binom(onlySel, onlyBase).toFixed(4)} |\n`;
}
if (arg("out")) writeFileSync(arg("out"), md);
console.log(md);
