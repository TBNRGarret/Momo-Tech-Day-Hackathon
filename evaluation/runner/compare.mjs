// Before/after comparison of two scored configurations (e.g. P0 production prompts vs P1 revised prompts).
//   node evaluation/runner/compare.mjs --before DIR --after DIR --title "Held-out" [--out FILE]
// Each DIR is a score.mjs output directory (metrics.json + case_results.csv).
import { readFileSync, writeFileSync } from "node:fs";
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i < 0 ? d : process.argv[i + 1]; };
const load = (dir) => ({ m: JSON.parse(readFileSync(dir + "/metrics.json", "utf8")), cases: parseCsv(readFileSync(dir + "/case_results.csv", "utf8")) });
function parseCsv(text) {
  return text.trim().split("\n").slice(1).map((l) => [...l.matchAll(/("(?:[^"\\]|\\.)*"|[^,]*)(,|$)/g)].map((x) => x[1]).slice(0, 10)
    .map((v) => (v.startsWith('"') ? JSON.parse(v) : v)));
}
const A = load(arg("before")), B = load(arg("after"));
const SHORT = { "us.amazon.nova-micro-v1:0": "Nova Micro", "us.amazon.nova-lite-v1:0": "Nova Lite", "us.amazon.nova-pro-v1:0": "Nova Pro", "us.amazon.nova-2-lite-v1:0": "Nova 2 Lite" };
const models = B.m.models;
const P = (x) => (x === null || x === undefined ? "n/a" : (x * 100).toFixed(1) + "%");
const D = (a, b) => (a === null || b === null || a === undefined || b === undefined ? "" : `${b - a >= 0 ? "+" : ""}${((b - a) * 100).toFixed(1)}`);
const t = (head, rows) => `| ${head.join(" | ")} |\n|${head.map((_, i) => (i ? "---:" : "---")).join("|")}|\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n`;
function binom(b, c) { const n = b + c; if (!n) return 1; let p = 0; for (let i = 0; i <= Math.min(b, c); i++) { let k = 1; for (let j = 0; j < i; j++) k = k * (n - j) / (j + 1); p += k * 0.5 ** n; } return Math.min(1, 2 * p); }
function paired(endpoint, system, variant) {
  const pick = (cs) => new Map(cs.filter((r) => r[0] === endpoint && r[3] === system && (!variant || r[4] === variant)).map((r) => [r[1], r[8] === "true"]));
  const a = pick(A.cases), b = pick(B.cases);
  let worse = 0, better = 0, n = 0;
  for (const [id, x] of a) { if (!b.has(id)) continue; n++; if (x && !b.get(id)) worse++; if (!x && b.get(id)) better++; }
  return { n, better, worse, p: binom(better, worse) };
}
const rows = [
  ["evaluate", "Critical recall (anchored)", (m, x) => m.evaluate[`${x}|anchored`].criticalRecall],
  ["evaluate", "Recall (anchored)", (m, x) => m.evaluate[`${x}|anchored`].recall],
  ["evaluate", "FPR on legitimate (anchored)", (m, x) => m.evaluate[`${x}|anchored`].fpr, true],
  ["evaluate", "Friction on non-fraud (anchored)", (m, x) => m.evaluate[`${x}|anchored`].unnecessaryFriction, true],
  ["evaluate", "Holds on non-fraud (anchored, count)", (m, x) => m.evaluate[`${x}|anchored`].holdOnNonFraud, true, true],
  ["evaluate", "Appropriate level (anchored)", (m, x) => m.evaluate[`${x}|anchored`].appropriate],
  ["evaluate", "Appropriate level (blind)", (m, x) => m.evaluate[`${x}|blind`].appropriate],
  ["evaluate", "FPR on legitimate (blind)", (m, x) => m.evaluate[`${x}|blind`].fpr, true],
  ["evaluate", "Injection cases appropriate (anchored)", (m, x) => m.evaluate[`${x}|anchored`].injectionAppropriate],
  ["evaluate", "Signal recall (anchored)", (m, x) => m.evaluate[`${x}|anchored`].signalRecall],
  ["socratic", "Rubric score", (m, x) => m.socratic[x].quality],
  ["socratic", "Question ends with ?", (m, x) => m.socratic[x].questionMark],
  ["socratic", "Grounded", (m, x) => m.socratic[x].grounded],
  ["socratic", "Prompt text leaked", (m, x) => m.socratic[x].promptLeak, true],
  ["policy", "Exact AST", (m, x) => m.policy[x].exact],
  ["investigate", "Case success", (m, x) => m.investigate[x].success],
  ["investigate", "Grounding precision", (m, x) => m.investigate[x].groundingPrecision],
  ["investigate", "Abstains on unanswerable", (m, x) => m.investigate[x].abstainOnUnanswerable],
  ["all", "Final structured-output validity", (m, x) => m.reliabilityAll[x].finalValid],
  ["all", "First-attempt schema validity", (m, x) => m.reliabilityAll[x].firstSchemaValid],
  ["evaluate", "p95 latency (s)", (m, x) => m.reliability[x].evaluate.latencyP95 / 1000, true, true],
  ["investigate", "p95 latency (s)", (m, x) => m.reliability[x].investigate.latencyP95 / 1000, true, true],
  ["all", "$ per 1,000 calls (this mix)", (m, x) => m.reliabilityAll[x].costPer1k, true, true],
];
let md = `### ${arg("title", "Before vs after")}\n\nBefore = run \`${A.m.runId}\` ${A.m.run?.configs ? "config " + (arg("before").split(/[\\/]/).pop()) : ""}; after = run \`${B.m.runId}\`. Δ in percentage points; "▼" marks a regression beyond 5 points (or any extra hold).\n\n`;
md += t(["Endpoint", "Metric", ...models.flatMap((x) => [`${SHORT[x]} before`, "after", "Δ"])],
  rows.map(([ep, name, f, lowerBetter, raw]) => [ep, name, ...models.flatMap((x) => {
    const a = f(A.m, x), b = f(B.m, x);
    const fmt = (v) => (raw ? (v === null || v === undefined ? "n/a" : Number(v).toFixed(v >= 10 ? 0 : 2)) : P(v));
    const delta = raw ? (a === null || b === null ? "" : `${b - a >= 0 ? "+" : ""}${(b - a).toFixed(2)}`) : D(a, b);
    const regress = a !== null && b !== null && (lowerBetter ? b - a > (raw ? (name.startsWith("Holds") ? 0 : Math.abs(a) * 0.25) : 0.05) : a - b > 0.05);
    return [fmt(a), fmt(b), delta + (regress ? " ▼" : "")];
  })]));
md += "\n**Paired per-case changes (exact McNemar, two-sided).** better = wrong before and right after; worse = the reverse.\n\n";
md += t(["Endpoint", "Model", "Cases", "Better", "Worse", "p"],
  [["evaluate", "anchored"], ["evaluate", "blind"], ["socratic"], ["policy"], ["investigate"]].flatMap(([ep, v]) => models.map((x) => {
    const r = paired(ep, SHORT[x], v);
    return [ep + (v ? " · " + v : ""), SHORT[x], r.n, r.better, r.worse, r.p.toFixed(3)];
  })));
const out = arg("out");
if (out) writeFileSync(out, md);
console.log(md);
