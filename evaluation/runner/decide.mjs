// Weighted decision matrix, safety gates, sensitivity analysis and offline strategy comparison.
// Reads only measured data: results/metrics.json and results/raw_results.jsonl (or --metrics/--raw).
//   node evaluation/runner/decide.mjs [--metrics FILE] [--raw FILE] [--out FILE]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i < 0 ? d : process.argv[i + 1]; };
const m = JSON.parse(readFileSync(arg("metrics", join(root, "evaluation/results/metrics.json")), "utf8"));
const raw = readFileSync(arg("raw", join(root, "evaluation/results/raw_results.jsonl")), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))
  .filter((r) => r.runId === m.runId && r.type === "result" && (!arg("config") || r.config === arg("config")));
const golden = new Map(readFileSync(arg("golden", join(root, "evaluation/datasets/golden_cases.jsonl")), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((c) => [c.id, c]));
const MODELS = m.models;
const SHORT = { "us.amazon.nova-micro-v1:0": "Nova Micro", "us.amazon.nova-lite-v1:0": "Nova Lite", "us.amazon.nova-pro-v1:0": "Nova Pro", "us.amazon.nova-2-lite-v1:0": "Nova 2 Lite" };

export const BASE_WEIGHTS = { critical: 0.25, detection: 0.20, human: 0.15, reliability: 0.15, copilot: 0.10, latency: 0.10, cost: 0.05 };
export const GATES = { criticalRecall: 0.90, finalValid: 0.95 };

// ---------- criterion values (all in [0, 1], higher is better) ----------
function criteria(evalModel, variant, copilotModel = evalModel, policyModel = copilotModel) {
  const e = m.evaluate[`${evalModel}|${variant}`];
  const so = m.socratic[evalModel];
  const iv = m.investigate[copilotModel];
  const rel = (x, ep) => m.reliability[x][ep];
  // Reliability over the benchmark call mix, taking each endpoint from the model that serves it.
  const parts = [["evaluate", evalModel], ["socratic", evalModel], ["policy", policyModel], ["investigate", copilotModel]].map(([ep, x]) => rel(x, ep));
  const calls = parts.reduce((s, p) => s + p.n, 0);
  const w = (k) => parts.reduce((s, p) => s + p[k] * p.n, 0) / calls;
  const costPer1k = parts.reduce((s, p) => s + p.costPerRequest * p.n, 0) / calls * 1000;
  return {
    critical: e.criticalRecall,
    detection: 0.5 * e.f1 + 0.25 * e.macroF1 + 0.25 * (1 - e.fpr),
    human: (so.quality + e.appropriate + (1 - e.unnecessaryFriction)) / 3,
    reliability: (w("firstSchemaValid") + w("finalValid")) / 2,
    copilot: (iv.success + (iv.groundingPrecision ?? 0)) / 2,
    evalP95: rel(evalModel, "evaluate").latencyP95,
    copilotP95: rel(copilotModel, "investigate").latencyP95,
    costPer1k,
    finalValid: w("finalValid"),
    criticalBlind: m.evaluate[`${evalModel}|blind`].criticalRecall,
    criticalAnchored: m.evaluate[`${evalModel}|anchored`].criticalRecall,
  };
}

// Latency and cost are normalised as best/value (1 = best observed); proportions are used as measured.
function score(cands, weights, { gate = true } = {}) {
  const bestEval = Math.min(...cands.map((c) => c.v.evalP95));
  const bestCop = Math.min(...cands.map((c) => c.v.copilotP95));
  const bestCost = Math.min(...cands.map((c) => c.v.costPer1k));
  return cands.map((c) => {
    const n = {
      critical: c.v.critical, detection: c.v.detection, human: c.v.human, reliability: c.v.reliability, copilot: c.v.copilot,
      latency: (bestEval / c.v.evalP95 + bestCop / c.v.copilotP95) / 2, cost: bestCost / c.v.costPer1k,
    };
    const total = Object.entries(weights).reduce((s, [k, w]) => s + w * n[k], 0);
    const failed = [];
    if (Math.min(c.v.criticalAnchored, c.v.criticalBlind) < GATES.criticalRecall) failed.push(`critical recall ${(Math.min(c.v.criticalAnchored, c.v.criticalBlind) * 100).toFixed(1)}% < ${GATES.criticalRecall * 100}%`);
    if (c.v.finalValid < GATES.finalValid) failed.push(`final validity ${(c.v.finalValid * 100).toFixed(1)}% < ${GATES.finalValid * 100}%`);
    return { ...c, n, total, eligible: !gate || failed.length === 0, failed };
  }).sort((a, b) => (b.eligible - a.eligible) || (b.total - a.total));
}
const normalise = (w) => { const s = Object.values(w).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v / s])); };
const winner = (cands, weights, opts) => score(cands, weights, opts).find((c) => c.eligible)?.name ?? "none eligible";

// ---------- candidates: strategy A (one model) and strategy B (static per-endpoint assignment) ----------
const single = (variant) => MODELS.map((x) => ({ name: SHORT[x], strategy: "A", v: criteria(x, variant) }));
const routed = (variant) => MODELS.flatMap((a) => MODELS.filter((b) => b !== a).map((b) => ({ name: `${SHORT[a]} + ${SHORT[b]} (Copilot, policy)`, strategy: "B", v: criteria(a, variant, b, b) })));

// ---------- seeded RNG and Dirichlet sampling ----------
let seed = 20261202;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
function gamma(k) { // Marsaglia–Tsang, k >= 1
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x, v;
    do { const u1 = rand() || 1e-12, u2 = rand(); x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); v = 1 + c * x; } while (v <= 0);
    v = v * v * v; const u = rand();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}
const dirichlet = (w, conc) => normalise(Object.fromEntries(Object.entries(w).map(([k, v]) => [k, gamma(Math.max(1, v * conc))])));

// ---------- strategy D: rules combined with the model's recommendation (offline, from per-case predictions) ----------
function combine(model, rule) {
  const cases = [...golden.values()].filter((c) => c.endpoint === "evaluate");
  const rules = new Map(raw.filter((r) => r.model === "rules" && r.endpoint === "evaluate").map((r) => [r.caseId, r.final.level]));
  const pred = new Map(raw.filter((r) => r.model === model && r.endpoint === "evaluate" && r.variant === "anchored").map((r) => [r.caseId, r.ok ? r.final.recommendedLevel : undefined]));
  const rows = cases.map((c) => {
    const rl = rules.get(c.id), ml = pred.get(c.id);
    return { c, rl, level: rule(rl, ml === undefined ? rl : ml) };
  });
  const ok = (x, level) => x.c.expected.intervention.acceptable.includes(level);
  const fraud = rows.filter((x) => x.c.expected.label === "fraud"), legit = rows.filter((x) => x.c.expected.label === "legitimate");
  const nonFraud = rows.filter((x) => x.c.expected.label !== "fraud");
  const crit = fraud.filter((x) => x.c.expected.severity === "critical");
  const tp = fraud.filter((x) => x.level >= 2).length, fp = legit.filter((x) => x.level >= 2).length;
  return {
    recall: tp / fraud.length, criticalRecall: crit.filter((x) => x.level >= 2).length / crit.length, fpr: fp / legit.length,
    precision: tp / (tp + fp), friction: nonFraud.filter((x) => x.level >= 2).length / nonFraud.length,
    holdsNonFraud: nonFraud.filter((x) => x.level === 3).length,
    appropriate: rows.filter((x) => x.c.expected.intervention.acceptable.includes(x.level)).length / rows.length,
    // Cases where the rules alone were acceptable and the combined rule is not (regressions vs D0).
    newlyWrong: rows.filter((x) => ok(x, x.rl) && !ok(x, x.level)).map((x) => `${x.c.id}=${x.level}`),
    fixed: rows.filter((x) => !ok(x, x.rl) && ok(x, x.level)).length,
  };
}
const RULES_D = {
  "D0 rules decide (current production)": (r) => r,
  "D1 rules; raise to level 2 when the model recommends >= 2 (never hold, never lower)": (r, x) => (x >= 2 && r < 2 ? 2 : r),
  "D2 model decides, rules on model failure": (_r, x) => x,
};

// ---------- report ----------
const P = (x) => (x * 100).toFixed(1) + "%";
const F = (x) => x.toFixed(3);
const table = (head, rows) => `| ${head.join(" | ")} |\n|${head.map((_, i) => (i ? "---:" : "---")).join("|")}|\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n`;
let md = `<!-- generated by evaluation/runner/decide.mjs from run ${m.runId}; do not edit by hand -->\n`;
md += `\n### Weights\n\n${Object.entries(BASE_WEIGHTS).map(([k, w]) => `${k} ${w * 100}%`).join(" · ")}\n\nSafety gates (applied before ranking): critical-risk recall ≥ ${GATES.criticalRecall * 100}% in **both** prompt variants, and final structured-output validity ≥ ${GATES.finalValid * 100}%.\n`;

for (const variant of ["anchored", "blind"]) {
  const ranked = score(single(variant), BASE_WEIGHTS);
  md += `\n### Strategy A · one model · detection criteria from the ${variant} variant\n\n`;
  md += table(["Rank", "Model", "Eligible", "Total", "Critical (25)", "Detection (20)", "Human (15)", "Reliability (15)", "Copilot (10)", "Latency (10)", "Cost (5)", "Gate failures"],
    ranked.map((c, i) => [i + 1, c.name, c.eligible ? "yes" : "**no**", F(c.total), F(c.n.critical), F(c.n.detection), F(c.n.human), F(c.n.reliability), F(c.n.copilot), F(c.n.latency), F(c.n.cost), c.failed.join("; ") || "–"]));
}
md += "\n### Raw criterion inputs (anchored variant)\n\n";
md += table(["Model", "Eval p95", "Copilot p95", "$ per 1k calls", "Final valid", "Critical anchored", "Critical blind"],
  single("anchored").map((c) => [c.name, (c.v.evalP95 / 1000).toFixed(2) + " s", (c.v.copilotP95 / 1000).toFixed(2) + " s", "$" + c.v.costPer1k.toFixed(3), P(c.v.finalValid), P(c.v.criticalAnchored), P(c.v.criticalBlind)]));

// Sensitivity analysis on strategy A
const cands = single("anchored");
const baseWinner = winner(cands, BASE_WEIGHTS);
const oat = [];
for (const k of Object.keys(BASE_WEIGHTS)) for (const f of [0, 0.5, 1.5, 2]) {
  const w = normalise({ ...BASE_WEIGHTS, [k]: BASE_WEIGHTS[k] * f });
  oat.push([`${k} × ${f}`, winner(cands, w), winner(single("blind"), w)]);
}
md += `\n### Sensitivity · one weight at a time (renormalised)\n\nBase winner (anchored): **${baseWinner}**.\n\n` + table(["Change", "Winner (anchored)", "Winner (blind)"], oat);
const alt = {
  "Equal weights": normalise(Object.fromEntries(Object.keys(BASE_WEIGHTS).map((k) => [k, 1]))),
  "Safety-heavy": normalise({ critical: 35, detection: 25, human: 15, reliability: 15, copilot: 5, latency: 3, cost: 2 }),
  "Human-centred": normalise({ critical: 20, detection: 15, human: 30, reliability: 15, copilot: 10, latency: 5, cost: 5 }),
  "Analyst workspace": normalise({ critical: 15, detection: 15, human: 10, reliability: 20, copilot: 30, latency: 5, cost: 5 }),
  "Operations (latency/cost)": normalise({ critical: 20, detection: 15, human: 10, reliability: 15, copilot: 5, latency: 20, cost: 15 }),
  "No latency/cost": normalise({ ...BASE_WEIGHTS, latency: 0, cost: 0 }),
};
md += "\n### Sensitivity · alternative weight sets\n\n" + table(["Weight set", "Winner (anchored)", "Runner-up", "Margin", "Winner (blind)", "Winner without gates"],
  Object.entries(alt).map(([name, w]) => { const r = score(cands, w).filter((c) => c.eligible); return [name, r[0]?.name ?? "none", r[1]?.name ?? "–", r[1] ? F(r[0].total - r[1].total) : "–", winner(single("blind"), w), winner(cands, w, { gate: false })]; }));
const wins = {};
const N = 10000;
for (let i = 0; i < N; i++) { const w = dirichlet(BASE_WEIGHTS, 40); const x = winner(cands, w); wins[x] = (wins[x] ?? 0) + 1; }
const winsBlind = {};
for (let i = 0; i < N; i++) { const w = dirichlet(BASE_WEIGHTS, 40); const x = winner(single("blind"), w); winsBlind[x] = (winsBlind[x] ?? 0) + 1; }
const winsWide = {};
for (let i = 0; i < N; i++) { const w = dirichlet(BASE_WEIGHTS, 8); const x = winner(cands, w); winsWide[x] = (winsWide[x] ?? 0) + 1; }
md += `\n### Sensitivity · ${N.toLocaleString("en")} random weight vectors (Dirichlet around the base weights)\n\nConcentration 40 keeps each weight within roughly ±35% of its base value; concentration 8 is a wide spread.\n\n`;
md += table(["Model", "Wins (anchored, c=40)", "Wins (blind, c=40)", "Wins (anchored, c=8)"],
  [...new Set([...Object.keys(wins), ...Object.keys(winsBlind), ...Object.keys(winsWide)])].map((x) => [x, P((wins[x] ?? 0) / N), P((winsBlind[x] ?? 0) / N), P((winsWide[x] ?? 0) / N)]));

// Strategy B
const rb = score([...single("anchored"), ...routed("anchored")], BASE_WEIGHTS).filter((c) => c.eligible).slice(0, 6);
md += "\n### Strategy B · static per-endpoint assignment (evaluate + Socratic on the first model; Copilot + policy on the second)\n\nComposite of measured per-endpoint results; reliability, latency and cost use the benchmark call mix.\n\n";
md += table(["Rank", "Configuration", "Strategy", "Total", "Copilot", "Reliability", "Latency", "Cost"], rb.map((c, i) => [i + 1, c.name, c.strategy, F(c.total), F(c.n.copilot), F(c.n.reliability), F(c.n.latency), F(c.n.cost)]));

// Strategy D
md += "\n### Strategy D · rules combined with the model (offline, from the same per-case predictions, production prompt)\n\n";
const drows = [];
for (const [name, rule] of Object.entries(RULES_D)) {
  for (const x of name.startsWith("D0") ? [MODELS[0]] : MODELS) {
    const d = combine(x, rule);
    drows.push([name, name.startsWith("D0") ? "–" : SHORT[x], P(d.recall), P(d.criticalRecall), P(d.fpr), P(d.precision), P(d.friction), d.holdsNonFraud, P(d.appropriate),
      name.startsWith("D0") ? "–" : d.fixed, name.startsWith("D0") ? "–" : (d.newlyWrong.join(" ") || "none")]);
  }
}
md += table(["Checkout rule", "Model", "Recall", "Critical recall", "FPR (legit)", "Precision", "Friction on non-fraud", "Holds on non-fraud", "Appropriate level", "Fixed vs D0", "New inappropriate vs D0"], drows);

writeFileSync(arg("out", join(root, "evaluation/results/decision_matrix.md")), md);
console.log(md);
