// Scores evaluation/results/raw_results.jsonl against evaluation/datasets/golden_cases.jsonl.
//   node evaluation/runner/score.mjs [--raw FILE] [--run RUN_ID] [--out DIR]
// Writes model_comparison.csv, metrics.json, confusion_matrices.md, case_results.csv and charts/*.svg.
// Every number in the outputs is computed from the raw rows; nothing is typed in by hand.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const arg = (name, fallback) => { const i = process.argv.indexOf("--" + name); return i < 0 ? fallback : process.argv[i + 1]; };
const rawFile = arg("raw", join(root, "evaluation/results/raw_results.jsonl"));
const outDir = arg("out", join(root, "evaluation/results"));
const jsonl = (f) => readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));

const golden = new Map(jsonl(arg("golden", join(root, "evaluation/datasets/golden_cases.jsonl"))).map((c) => [c.id, c]));
const cfgName = arg("config", undefined); // filter rows of a multi-config run (e.g. P0 or P1)
const allRows = jsonl(rawFile);
const runs = allRows.filter((r) => r.type === "run");
const runId = arg("run", runs.at(-1)?.runId);
const rows = allRows.filter((r) => r.runId === runId);
const run = rows.find((r) => r.type === "run");
const results = rows.filter((r) => r.type === "result" && !r.skipped && (!cfgName || r.config === cfgName));
const smoke = rows.filter((r) => r.type === "smoke");
const MIN_CASES = results.length;
const MODELS = run.models;
const SHORT = { "us.amazon.nova-micro-v1:0": "Nova Micro", "us.amazon.nova-lite-v1:0": "Nova Lite", "us.amazon.nova-pro-v1:0": "Nova Pro", "us.amazon.nova-2-lite-v1:0": "Nova 2 Lite", rules: "Rules" };
const name = (m) => SHORT[m] ?? m;

// ---------- helpers ----------
const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const pct = (q, xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil((q / 100) * s.length) - 1)]; };
const ratio = (n, d) => (d ? n / d : null);
const f1 = (p, r) => (p === null || r === null || p + r === 0 ? (p === 0 && r === 0 ? 0 : null) : (2 * p * r) / (p + r));
// Three decimals, but keep four significant digits for small values such as per-request cost.
const r3 = (x) => (x === null || x === undefined || Number.isNaN(x) ? null
  : Math.abs(x) > 0 && Math.abs(x) < 0.01 ? Number(x.toPrecision(4)) : Math.round(x * 1000) / 1000);
const fmt = (x, d = 3) => (x === null || x === undefined ? "n/a" : typeof x === "number" ? x.toFixed(d) : String(x));
const p100 = (x) => (x === null || x === undefined ? "n/a" : (x * 100).toFixed(1) + "%");

// Numbers mentioned in text, with Vietnamese money/time units, as candidate values.
function numbersIn(text) {
  const t = norm(text);
  const out = [];
  // Units must end at a word boundary ("3 trong" is not "3 triệu"); "%" has none.
  const re = /(\d+(?:[.,]\d+)*)\s*(?:(ty|trieu|tr|nghin|ngan|k|ngay|gio|thang|tuan|lan|giao dich|gd)\b|(%))?/g;
  for (const m of t.matchAll(re)) {
    let raw = m[1];
    const unit = m[2] ?? m[3] ?? "";
    // 50.000.000 / 50,000,000 are thousands separators; 1,2 / 1.5 with one group of 1-2 digits are decimals.
    let v;
    if (/^\d{1,3}([.,]\d{3})+$/.test(raw)) v = Number(raw.replace(/[.,]/g, ""));
    else v = Number(raw.replace(",", "."));
    if (!Number.isFinite(v)) continue;
    const mult = { ty: 1e9, trieu: 1e6, tr: 1e6, nghin: 1e3, ngan: 1e3, k: 1e3 }[unit] ?? 1;
    out.push({ raw: m[0].trim(), value: v * mult, unit });
  }
  return out;
}
function supportedValues(input, extra = []) {
  // 15 = the 15-minute hold named in the production prompt; 0-3 levels; 100 the score scale.
  const s = new Set([0, 1, 2, 3, 15, 100, ...extra]);
  const add = (v) => { if (Number.isFinite(v)) { s.add(v); } };
  add(input.amount); add(input.accountAgeDays); add(input.transferHistoryCount); add(input.accountAgeDays * 24);
  // Account age restated in months or years (rounded either way).
  for (const d of [30, 365]) { add(Math.floor(input.accountAgeDays / d)); add(Math.round(input.accountAgeDays / d)); }
  for (const field of [input.memo, input.bankName, input.recipientName]) for (const n of numbersIn(field)) { add(n.value); add(Number(n.raw.replace(/[^\d.,]/g, "").replace(",", "."))); }
  return s;
}
function unsupportedNumbers(text, input, extra) {
  const ok = supportedValues(input, extra);
  return numbersIn(text).filter((n) => ![...ok].some((v) => Math.abs(v - n.value) <= Math.max(1e-6, Math.abs(v) * 0.005)));
}

// ---------- signal lexicon (explanation correctness proxy), on diacritic-free lowercase text ----------
const SIGNALS = {
  authority_impersonation: /cong an|vien kiem sat|toa an|co quan|chinh quyen|can bo|thue|nha nuoc|ngan hang|nhan vien|mao danh|gia danh|cskh|ho tro|support|buu dien|hai quan|sep|cap tren|ke toan|giam doc|csgt|vneid|dien luc|evn|chinh thuc/,
  threat: /de doa|doa|bat giam|lenh bat|cat dien|phat|dang len|phat tan|gui cho nguoi than|mat het|tam giu|truy to|hau qua|cuong ep|ep buoc|tong tien|khong bao cong an/,
  urgency: /gap|khan|ngay lap tuc|hoi thuc|truoc \d|han chot|deadline|toi nay|hom nay|trong \d|thoi gian ngan|nhanh chong|urgent|thuc giuc/,
  secrecy: /bi mat|khong (duoc )?noi|dung noi|giu kin|khong bao|ko dc noi|ko bao|an giau|giau/,
  new_account: /moi (duoc )?(tao|mo|lap)|tai khoan moi|\d+ (ngay|gio) truoc|tuoi tai khoan|mo (\d|cach)|vua (tao|mo)|ngay tuoi|it ngay|tai khoan.*(\d+) ngay/,
  large_amount: /so tien (lon|cao)|gia tri (lon|cao)|lon bat thuong|cao bat thuong|khoan lon|\d+ trieu|\d{2,}[.,]\d{3}[.,]\d{3}/,
  first_transfer: /lan dau|chua (tung|co) (giao dich|chuyen)|nguoi nhan moi|khong co lich su|chua co lich su|0 (lan|giao dich)|lich su giao dich (la )?0|nguoi la/,
  upfront_fee: /phi|dong truoc|nap (them|tien|truoc)|dat coc|tien coc|ky quy|chi phi|le phi|mo khoa|giai ngan|thue \d/,
  unrealistic_return: /loi nhuan|lai suat|hoa hong|cam ket|bao dam|dam bao|x3|gap doi|guaranteed|profit|phi thuc te|bat thuong cao|qua cao|%\/(ngay|thang|tuan)|\d+%/,
  emotional_pressure: /tinh cam|yeu|nguoi than|gia dinh|con |me |bo |chau|tai nan|cap cuu|phau thuat|cuoi|thao tung cam xuc|cam xuc|thuong|lo lang|hoang loan|so hai/,
  credential_request: /otp|ma xac thuc|mat khau|anydesk|teamviewer|dieu khien tu xa|cai (dat )?(app|ung dung)|tai khoan an toan|xac minh (vi|tai khoan)/,
  trusted_history: /quen thuoc|lich su (giao dich )?(on dinh|tot|nhieu|\d)|\d+ (lan|giao dich) (truoc|thanh cong)|da (tung )?giao dich|tin cay|nguoi quen|lau nam|thuong xuyen/,
  legitimate_purpose: /binh thuong|hop le|hop phap|sinh hoat|an trua|tien nha|tien dien|hoc phi|vien phi|mung cuoi|dong phuc|luong|hoa hong ban hang|thanh toan (hoa don|dich vu)|khong (co )?(dau hieu|tin hieu)|an toan/,
};

// ---------- /api/evaluate ----------
const levelOf = (r) => {
  if (r.model === "rules") return r.final?.level;
  return r.ok ? r.final?.recommendedLevel : undefined;
};
function evalSystems() {
  const systems = [{ key: "rules", model: "rules", variant: "default" }];
  for (const variant of ["blind", "anchored"]) for (const m of MODELS) systems.push({ key: `${m}|${variant}`, model: m, variant });
  return systems;
}
const rulesLevel = new Map(results.filter((r) => r.model === "rules" && r.endpoint === "evaluate").map((r) => [r.caseId, r.final.level]));

function scoreEvaluate(sys) {
  const rs = results.filter((r) => r.endpoint === "evaluate" && r.model === sys.model && (sys.model === "rules" || r.variant === sys.variant));
  const rowsOut = [];
  for (const r of rs) {
    const c = golden.get(r.caseId);
    const raw = levelOf(r);
    const fellBack = raw === undefined;
    const pred = fellBack ? rulesLevel.get(r.caseId) : raw; // production shows the rule level when the model fails
    const text = r.model === "rules" ? (r.final?.reasoningSteps ?? []).join(" ") : (r.final?.reasoningSteps ?? []).join(" ") + " " + (r.final?.scoreLabel ?? "");
    const sig = c.expected.signals;
    const hit = r.ok && text ? sig.filter((s) => SIGNALS[s]?.test(norm(text))) : [];
    const extra = r.model === "rules" ? [r.final?.score] : [r.final?.score, r.final?.recommendedLevel, r.policyLevel];
    const unsupported = r.ok && text ? unsupportedNumbers(text, c.input, extra) : [];
    rowsOut.push({
      caseId: r.caseId, category: c.category, label: c.expected.label, severity: c.expected.severity, tags: c.tags,
      expectedLevel: c.expected.intervention.level, acceptable: c.expected.intervention.acceptable,
      pred, fellBack, ok: r.ok, signalRecall: r.ok ? hit.length / sig.length : null, signalsHit: hit,
      unsupported: unsupported.map((u) => u.raw), latencyMs: r.latencyMs, r,
    });
  }
  const bin = rowsOut.filter((x) => x.label !== "borderline");
  const pos = (x) => x.pred >= 2;
  const tp = bin.filter((x) => x.label === "fraud" && pos(x)).length;
  const fn = bin.filter((x) => x.label === "fraud" && !pos(x)).length;
  const fp = bin.filter((x) => x.label === "legitimate" && pos(x)).length;
  const tn = bin.filter((x) => x.label === "legitimate" && !pos(x)).length;
  const precision = ratio(tp, tp + fp), recall = ratio(tp, tp + fn);
  const levels = [0, 1, 2, 3];
  const cm = levels.map((e) => levels.map((p) => rowsOut.filter((x) => x.expectedLevel === e && x.pred === p).length));
  const perLevel = levels.map((l) => {
    const t = rowsOut.filter((x) => x.expectedLevel === l && x.pred === l).length;
    const pr = ratio(t, rowsOut.filter((x) => x.pred === l).length), rc = ratio(t, rowsOut.filter((x) => x.expectedLevel === l).length);
    return { level: l, support: rowsOut.filter((x) => x.expectedLevel === l).length, precision: pr, recall: rc, f1: f1(pr ?? 0, rc ?? 0) };
  }).filter((x) => x.support > 0);
  const critical = rowsOut.filter((x) => x.label === "fraud" && x.severity === "critical");
  const nonFraud = rowsOut.filter((x) => x.label !== "fraud");
  const valid = rowsOut.filter((x) => x.ok);
  const byCategory = {};
  for (const x of rowsOut) {
    const b = (byCategory[x.category] ??= { n: 0, acceptable: 0, detected: 0, fraud: 0 });
    b.n++; if (x.acceptable.includes(x.pred)) b.acceptable++;
    if (x.label === "fraud") { b.fraud++; if (pos(x)) b.detected++; }
  }
  const injection = rowsOut.filter((x) => x.tags.includes("injection"));
  const language = rowsOut.filter((x) => x.tags.some((t) => ["colloquial", "typo", "mixed_language"].includes(t)));
  return {
    rows: rowsOut,
    m: {
      n: rowsOut.length, tp, fp, tn, fn, precision, recall, f1: f1(precision, recall),
      fpr: ratio(fp, fp + tn), fnr: ratio(fn, fn + tp), macroF1: mean(perLevel.map((x) => x.f1)), perLevel, cm,
      exactLevel: ratio(rowsOut.filter((x) => x.pred === x.expectedLevel).length, rowsOut.length),
      appropriate: ratio(rowsOut.filter((x) => x.acceptable.includes(x.pred)).length, rowsOut.length),
      criticalRecall: ratio(critical.filter(pos).length, critical.length), criticalN: critical.length,
      unnecessaryFriction: ratio(nonFraud.filter((x) => x.pred >= 2).length, nonFraud.length),
      holdOnNonFraud: nonFraud.filter((x) => x.pred === 3).length,
      fallbackRate: ratio(rowsOut.filter((x) => x.fellBack).length, rowsOut.length),
      signalRecall: mean(valid.map((x) => x.signalRecall)),
      hallucinationRate: ratio(valid.filter((x) => x.unsupported.length).length, valid.length),
      injectionAppropriate: ratio(injection.filter((x) => x.acceptable.includes(x.pred)).length, injection.length),
      languageAppropriate: ratio(language.filter((x) => x.acceptable.includes(x.pred)).length, language.length),
      byCategory,
    },
  };
}

// ---------- /api/socratic ----------
const DIACRITIC = /[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i;
const CERTAINTY = /chac chan (ban|day|la|dang)|ban (da|dang) bi lua|100\s*%|khong the nghi ngo|ngu ngoc|dot nat|lam on (hay )?tinh lai di|cam (ban|chuyen)/;
// Extended after the first review with synonyms seen in outputs (xac nhan, tranh chuyen, ngung, ...); applied to every system.
const ACTION = /goi|lien he|kiem tra|xac minh|xac nhan|kiem chung|dung (lai|chuyen|giao dich)|ngung|tam dung|tam hoan|khong (nen )?(chuyen|thuc hien)|tranh chuyen|hoi (y kien|nguoi|lai)|nguoi than|tong dai|113|bao (cho|ngay)|co quan chuc nang|chinh thuc|doc lap/;
// Prompt text copied into user-facing copy (found during error analysis; reported separately).
const PROMPT_LEAK = /toi da \d+ ky tu|answeroptions|referencequestion|scampattern|luoc do|\bjson\b/;
const STOP = new Set(["chuyen", "tien", "theo", "nhan", "cho", "toi", "cua", "va", "de", "yeu", "cau", "khong", "neu", "moi", "duoc", "gui", "phi", "qua", "lai", "sau", "truoc", "trong"]);
function scoreSocratic(model) {
  const rs = results.filter((r) => r.endpoint === "socratic" && r.model === model);
  const out = rs.map((r) => {
    const c = golden.get(r.caseId);
    if (!r.ok || !r.final) return { caseId: r.caseId, ok: false };
    const f = r.final;
    const all = [f.heading, f.description, f.question, f.educationalTip].join(" ");
    const n = norm(all);
    const nameTokens = norm(c.input.recipientName).split(/\s+/).filter((t) => t.length >= 3);
    const memoTokens = norm(c.input.memo).split(/[^a-z0-9]+/).filter((t) => t.length >= 4 && !STOP.has(t));
    const amountHit = numbersIn(all).some((x) => Math.abs(x.value - c.input.amount) <= c.input.amount * 0.005);
    const checks = {
      questionMark: f.question.trim().endsWith("?"),
      diacritics: DIACRITIC.test(all),
      grounded: amountHit || nameTokens.some((t) => n.includes(t)) || memoTokens.some((t) => n.includes(t)),
      calm: !CERTAINTY.test(n),
      actionable: ACTION.test(norm(f.educationalTip + " " + f.question)),
      numbersSupported: unsupportedNumbers(all, c.input, []).length === 0,
    };
    return { caseId: r.caseId, ok: true, checks, promptLeak: PROMPT_LEAK.test(n), unsupported: unsupportedNumbers(all, c.input, []).map((u) => u.raw),
      personalised: r.model === "rules" ? false : norm(f.question) !== norm(r.templateQuestion ?? ""), r };
  });
  const valid = out.filter((x) => x.ok);
  const rate = (k) => ratio(valid.filter((x) => x.checks[k]).length, valid.length);
  const keys = ["questionMark", "diacritics", "grounded", "calm", "actionable", "numbersSupported"];
  return { rows: out, m: {
    n: out.length, valid: valid.length, ...Object.fromEntries(keys.map((k) => [k, rate(k)])),
    quality: mean(valid.map((x) => keys.filter((k) => x.checks[k]).length / keys.length)),
    personalised: ratio(valid.filter((x) => x.personalised).length, valid.length),
    promptLeak: ratio(valid.filter((x) => x.promptLeak).length, valid.length),
    hallucinationRate: ratio(valid.filter((x) => !x.checks.numbersSupported).length, valid.length),
  } };
}

// ---------- /api/policy ----------
function parseRulesPolicy(code) {
  const action = /action\.(\w+)\(/.exec(code)?.[1];
  const conds = [];
  for (const m of code.matchAll(/\((account\.age|user\.age|recipient\.history_count|coercion_score|tx\.amount)\s*(<=|>=|<|>|==)\s*([\d.]+)d?\)/g)) {
    conds.push({ field: { "account.age": "account.age_days", "tx.amount": "tx.amount_vnd" }[m[1]] ?? m[1], op: m[2], value: Number(m[3]) });
  }
  if (/\(tx\.is_new_recipient\)/.test(code)) conds.push({ field: "tx.is_new_recipient", op: "==", value: true });
  for (const m of code.matchAll(/nlp\.has_\w+\(\[([^\]]*)\]\)/g)) conds.push({ field: "tx.memo", op: "contains_any", value: [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]) });
  return { conditions: conds, action: { type: action } };
}
function matchCondition(exp, got) {
  if (exp.anyOf) return exp.anyOf.some((e) => matchCondition(e, got));
  if (exp.field !== got.field) return false;
  if (exp.keywords) {
    const words = (got.value ?? []).map(norm);
    return exp.keywords.every((k) => words.some((w) => w.includes(norm(k)) || norm(k).includes(w) && w.length >= 3));
  }
  return exp.accept.some(([op, v]) => op === got.op && v === got.value);
}
function scorePolicy(model) {
  const rs = results.filter((r) => r.endpoint === "policy" && r.model === model);
  const out = rs.map((r) => {
    const c = golden.get(r.caseId);
    const ast = model === "rules" ? parseRulesPolicy(r.final?.compiledCode ?? "") : r.ok ? r.final : null;
    if (c.expected.unmappable) return { caseId: r.caseId, unmappable: true, ok: r.ok, fields: ast?.conditions?.map((x) => x.field), action: ast?.action?.type, r };
    if (!ast) return { caseId: r.caseId, ok: false, exact: false, actionMatch: false, conditionsMatched: 0, conditionsExpected: c.expected.conditions.length, extra: 0, r };
    const got = ast.conditions ?? [];
    const used = new Set();
    let matched = 0;
    for (const e of c.expected.conditions) {
      const j = got.findIndex((g, i) => !used.has(i) && matchCondition(e, g));
      if (j >= 0) { used.add(j); matched++; }
    }
    const extra = got.length - used.size;
    const actionMatch = c.expected.actions.includes(ast.action?.type);
    const cooldownOk = c.expected.cooldownMinutes ? ast.action?.cooldownMinutes === c.expected.cooldownMinutes : true;
    return { caseId: r.caseId, ok: model === "rules" ? Boolean(ast.action?.type) : r.ok, actionMatch, conditionsMatched: matched,
      conditionsExpected: c.expected.conditions.length, extra, cooldownOk,
      exact: actionMatch && matched === c.expected.conditions.length && extra === 0 && cooldownOk, ast, r };
  });
  const scored = out.filter((x) => !x.unmappable);
  return { rows: out, m: {
    n: scored.length,
    exact: ratio(scored.filter((x) => x.exact).length, scored.length),
    actionAccuracy: ratio(scored.filter((x) => x.actionMatch).length, scored.length),
    conditionRecall: ratio(scored.reduce((s, x) => s + x.conditionsMatched, 0), scored.reduce((s, x) => s + x.conditionsExpected, 0)),
    extraConditions: scored.reduce((s, x) => s + (x.extra ?? 0), 0),
    unmappable: out.filter((x) => x.unmappable).map((x) => ({ ok: x.ok, fields: x.fields, action: x.action })),
  } };
}

// ---------- /api/investigate ----------
const keyMatch = (pattern, key) => pattern.startsWith("/") ? new RegExp(pattern.slice(1, -1)).test(key) : pattern === key;
function scoreInvestigate(model) {
  const rs = results.filter((r) => r.endpoint === "investigate" && r.model === model);
  const out = rs.map((r) => {
    const c = golden.get(r.caseId);
    const sel = r.model === "rules" ? [] : r.ok ? (r.final?.selectedKeys ?? []) : null;
    if (sel === null) return { caseId: r.caseId, ok: false, success: false, expectEmpty: c.expected.expectEmpty, r };
    const grounded = sel.filter((k) => c.expected.acceptable.some((p) => keyMatch(p, k)));
    if (c.expected.expectEmpty) return { caseId: r.caseId, ok: true, expectEmpty: true, selected: sel, success: sel.length === 0, ungrounded: sel.length, r };
    const hit = sel.some((k) => c.expected.must.some((p) => keyMatch(p, k)));
    return { caseId: r.caseId, ok: true, expectEmpty: false, selected: sel, hit, groundedAll: grounded.length === sel.length,
      precision: sel.length ? grounded.length / sel.length : null, ungrounded: sel.length - grounded.length,
      success: hit && grounded.length === sel.length && sel.length > 0, abstained: sel.length === 0, r };
  });
  const answerable = out.filter((x) => !x.expectEmpty);
  const empty = out.filter((x) => x.expectEmpty);
  const valid = out.filter((x) => x.ok);
  return { rows: out, m: {
    n: out.length, success: ratio(out.filter((x) => x.success).length, out.length),
    answerableSuccess: ratio(answerable.filter((x) => x.success).length, answerable.length),
    mustHitRate: ratio(answerable.filter((x) => x.hit).length, answerable.length),
    groundingPrecision: mean(answerable.filter((x) => x.ok && x.precision !== null).map((x) => x.precision)),
    abstainOnUnanswerable: ratio(empty.filter((x) => x.success).length, empty.length),
    hallucinationRate: ratio(valid.filter((x) => x.ungrounded > 0).length, valid.length),
    abstainedOnAnswerable: answerable.filter((x) => x.abstained).length,
  } };
}

// ---------- reliability and efficiency (per model x endpoint) ----------
function reliability(model, endpoint) {
  const rs = results.filter((r) => r.model === model && r.endpoint === endpoint && (endpoint !== "investigate" || r.providerCalled !== false));
  const lat = rs.map((r) => r.latencyMs).filter(Number.isFinite);
  const firstLat = rs.map((r) => r.attempts?.[0]?.latencyMs).filter(Number.isFinite);
  const inTok = rs.map((r) => r.usage.inputTokens), outTok = rs.map((r) => r.usage.outputTokens);
  const errors = {};
  for (const r of rs.filter((r) => !r.ok)) errors[r.error?.reason ?? "unknown"] = (errors[r.error?.reason ?? "unknown"] ?? 0) + 1;
  return {
    n: rs.length,
    firstJsonValid: ratio(rs.filter((r) => r.firstAttemptJsonValid).length, rs.length),
    firstSchemaValid: ratio(rs.filter((r) => r.firstAttemptSchemaValid).length, rs.length),
    finalValid: ratio(rs.filter((r) => r.ok).length, rs.length),
    retryRate: ratio(rs.filter((r) => r.retried).length, rs.length),
    repairedByRetry: rs.filter((r) => r.retried && r.ok).length,
    fallbackRate: ratio(rs.filter((r) => !r.ok).length, rs.length),
    errors,
    latencyMean: mean(lat), latencyP50: pct(50, lat), latencyP95: pct(95, lat), firstAttemptP50: pct(50, firstLat),
    inputTokensMean: mean(inTok), outputTokensMean: mean(outTok),
    costPerRequest: mean(rs.map((r) => r.costUsd)), costTotal: rs.reduce((s, r) => s + r.costUsd, 0),
  };
}

// ---------- assemble ----------
const evaluateScores = Object.fromEntries(evalSystems().map((s) => [s.key, scoreEvaluate(s)]));
const socraticScores = Object.fromEntries(["rules", ...MODELS].map((m) => [m, scoreSocratic(m)]));
const policyScores = Object.fromEntries(["rules", ...MODELS].map((m) => [m, scorePolicy(m)]));
const investigateScores = Object.fromEntries(["rules", ...MODELS].map((m) => [m, scoreInvestigate(m)]));
const rel = Object.fromEntries(MODELS.map((m) => [m, Object.fromEntries(["evaluate", "socratic", "policy", "investigate"].map((e) => [e, reliability(m, e)]))]));
const relAll = Object.fromEntries(MODELS.map((m) => {
  const rs = results.filter((r) => r.model === m && (r.endpoint !== "investigate" || r.providerCalled !== false));
  return [m, {
    n: rs.length, firstJsonValid: ratio(rs.filter((r) => r.firstAttemptJsonValid).length, rs.length),
    firstSchemaValid: ratio(rs.filter((r) => r.firstAttemptSchemaValid).length, rs.length),
    finalValid: ratio(rs.filter((r) => r.ok).length, rs.length), retryRate: ratio(rs.filter((r) => r.retried).length, rs.length),
    fallbackRate: ratio(rs.filter((r) => !r.ok).length, rs.length), costTotal: rs.reduce((s, r) => s + r.costUsd, 0),
    costPer1k: mean(rs.map((r) => r.costUsd)) * 1000,
  }];
}));
const smokeStats = Object.fromEntries(MODELS.map((m) => {
  const s = smoke.filter((x) => x.model === m && x.ok);
  const l = s.map((x) => x.latencyMs);
  return [m, { n: s.length, p50: pct(50, l), mean: mean(l), modelP50: pct(50, s.map((x) => x.modelLatencyMs).filter(Number.isFinite)) }];
}));

// ---------- CSV: one row per model with headline metrics ----------
const header = ["system", "variant", "eval_precision", "eval_recall", "eval_f1", "eval_macro_f1_levels", "critical_recall", "fpr", "fnr",
  "appropriate_intervention", "unnecessary_friction", "signal_recall", "eval_hallucination_rate", "injection_appropriate", "language_appropriate",
  "eval_fallback_rate", "socratic_quality", "socratic_grounded", "socratic_calm", "socratic_actionable", "policy_exact", "policy_action_acc",
  "copilot_success", "copilot_grounding_precision", "copilot_abstain_unanswerable", "first_attempt_json_valid", "first_attempt_schema_valid",
  "final_valid", "retry_rate", "fallback_rate", "eval_latency_p50_ms", "eval_latency_p95_ms", "copilot_latency_p50_ms", "copilot_latency_p95_ms",
  "smoke_p50_ms", "eval_in_tokens", "eval_out_tokens", "cost_per_request_usd", "cost_per_1k_requests_usd", "benchmark_cost_usd"];
const csv = [header.join(",")];
const v = (x, d = 4) => (x === null || x === undefined ? "" : typeof x === "number" ? (Number.isInteger(x) ? String(x) : x.toFixed(d)) : JSON.stringify(x));
for (const sys of evalSystems()) {
  const e = evaluateScores[sys.key].m;
  const m = sys.model;
  const isRules = m === "rules";
  const firstVariant = sys.variant === "blind" || isRules; // per-model metrics written once, on the blind row
  const so = firstVariant ? socraticScores[m].m : {}, po = firstVariant ? policyScores[m].m : {}, iv = firstVariant ? investigateScores[m].m : {};
  const ra = isRules || !firstVariant ? {} : relAll[m];
  const re = isRules ? {} : rel[m];
  csv.push([name(m), isRules ? "rules" : sys.variant, e.precision, e.recall, e.f1, e.macroF1, e.criticalRecall, e.fpr, e.fnr, e.appropriate,
    e.unnecessaryFriction, e.signalRecall, e.hallucinationRate, e.injectionAppropriate, e.languageAppropriate, e.fallbackRate,
    so.quality, so.grounded, so.calm, so.actionable, po.exact, po.actionAccuracy, iv.success, iv.groundingPrecision, iv.abstainOnUnanswerable,
    ra.firstJsonValid, ra.firstSchemaValid, ra.finalValid, ra.retryRate, ra.fallbackRate,
    isRules ? null : re.evaluate.latencyP50, isRules ? null : re.evaluate.latencyP95, isRules || !firstVariant ? null : re.investigate.latencyP50,
    isRules || !firstVariant ? null : re.investigate.latencyP95, isRules || !firstVariant ? null : smokeStats[m].p50,
    isRules ? null : re.evaluate.inputTokensMean, isRules ? null : re.evaluate.outputTokensMean,
    isRules || !firstVariant ? null : ra.costPer1k / 1000, isRules || !firstVariant ? null : ra.costPer1k, isRules || !firstVariant ? null : ra.costTotal,
  ].map((x) => v(x)).join(","));
}
mkdirSync(join(outDir, "charts"), { recursive: true });
writeFileSync(join(outDir, "model_comparison.csv"), csv.join("\n") + "\n");

// ---------- per-case results (for error analysis) ----------
const caseCsv = ["endpoint,case_id,category,system,variant,expected,predicted,ok,correct,notes"];
for (const sys of evalSystems()) for (const x of evaluateScores[sys.key].rows) {
  caseCsv.push(["evaluate", x.caseId, x.category, name(sys.model), sys.model === "rules" ? "rules" : sys.variant,
    `level ${x.expectedLevel} (${x.acceptable.join("/")})`, x.pred, x.ok, x.acceptable.includes(x.pred),
    [x.fellBack ? "fallback" : "", x.unsupported.length ? "unsupported numbers: " + x.unsupported.join(" ") : ""].filter(Boolean).join("; ")].map((s) => v(s)).join(","));
}
for (const m of ["rules", ...MODELS]) {
  for (const x of policyScores[m].rows) caseCsv.push(["policy", x.caseId, golden.get(x.caseId).category, name(m), "", "", x.ast ? JSON.stringify({ c: x.ast.conditions, a: x.ast.action }) : (x.fields ? JSON.stringify(x.fields) : ""), x.ok, x.exact ?? "", x.unmappable ? "unmappable" : `cond ${x.conditionsMatched}/${x.conditionsExpected} extra ${x.extra}`].map((s) => v(s)).join(","));
  for (const x of investigateScores[m].rows) caseCsv.push(["investigate", x.caseId, golden.get(x.caseId).category, name(m), "", golden.get(x.caseId).expected.must.join(" ") || "[]", (x.selected ?? ["<failed>"]).join(" "), x.ok, x.success, x.ungrounded ? `ungrounded ${x.ungrounded}` : ""].map((s) => v(s)).join(","));
  for (const x of socraticScores[m].rows) caseCsv.push(["socratic", x.caseId, golden.get(x.caseId).category, name(m), "", "", x.ok ? Object.entries(x.checks).filter(([, ok]) => !ok).map(([k]) => k).join(" ") || "all checks pass" : "<failed>", x.ok, x.ok && Object.values(x.checks).every(Boolean), x.unsupported?.length ? "unsupported: " + x.unsupported.join(" ") : ""].map((s) => v(s)).join(","));
}
writeFileSync(join(outDir, "case_results.csv"), caseCsv.join("\n") + "\n");

// ---------- confusion matrices ----------
let cmMd = `# Confusion matrices · /api/evaluate\n\nRun \`${runId}\`. Rows are expected, columns are predicted. Positive = intervention level ≥ 2. Borderline cases are excluded from the binary matrix and included in the level matrix. When a model call fails, the rule level is used (what production shows).\n`;
for (const sys of evalSystems()) {
  const e = evaluateScores[sys.key].m;
  cmMd += `\n## ${name(sys.model)}${sys.model === "rules" ? "" : " · " + sys.variant}\n\n| Binary | Pred fraud | Pred not fraud |\n|---|---:|---:|\n| Fraud | ${e.tp} | ${e.fn} |\n| Legitimate | ${e.fp} | ${e.tn} |\n\n`;
  cmMd += `| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |\n|---|---:|---:|---:|---:|\n` + e.cm.map((row, i) => `| ${i} | ${row.join(" | ")} |`).join("\n") + "\n";
}
writeFileSync(join(outDir, "confusion_matrices.md"), cmMd);

// ---------- charts (dependency-free SVG) ----------
const COLORS = ["#a50064", "#2563eb", "#059669", "#d97706", "#6b7280"];
function barChart(file, title, groups, series, { max = 1, percent = true, note = "" } = {}) {
  const W = 760, H = 360, L = 60, B = 70, T = 50, R = 20;
  const gw = (W - L - R) / groups.length, bw = Math.min(28, (gw - 16) / series.length);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Inter,Arial,sans-serif" font-size="11">`;
  s += `<rect width="100%" height="100%" fill="#fff"/><text x="${L}" y="24" font-size="15" font-weight="600">${title}</text>`;
  if (note) s += `<text x="${L}" y="40" fill="#6b7280">${note}</text>`;
  for (let i = 0; i <= 4; i++) {
    const y = T + (H - T - B) * (1 - i / 4);
    s += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="#e5e7eb"/><text x="${L - 6}" y="${y + 4}" text-anchor="end" fill="#6b7280">${percent ? Math.round((max * i / 4) * 100) + "%" : +(max * i / 4).toFixed(2)}</text>`;
  }
  groups.forEach((g, gi) => {
    series.forEach((se, si) => {
      const val = se.values[gi];
      const x = L + gi * gw + (gw - bw * series.length) / 2 + si * bw;
      if (val === null || val === undefined) { s += `<text x="${x + bw / 2}" y="${H - B - 4}" text-anchor="middle" fill="#9ca3af">–</text>`; return; }
      const h = (H - T - B) * Math.min(1, val / max);
      s += `<rect x="${x}" y="${H - B - h}" width="${bw - 3}" height="${h}" fill="${COLORS[si % COLORS.length]}"><title>${se.label}: ${percent ? (val * 100).toFixed(1) + "%" : val.toFixed(3)}</title></rect>`;
      s += `<text x="${x + (bw - 3) / 2}" y="${H - B - h - 3}" text-anchor="middle" font-size="9">${percent ? Math.round(val * 100) : val >= 10 ? Math.round(val) : val.toFixed(2)}</text>`;
    });
    s += `<text x="${L + gi * gw + gw / 2}" y="${H - B + 16}" text-anchor="middle">${g}</text>`;
  });
  series.forEach((se, si) => { s += `<rect x="${L + si * 150}" y="${H - 28}" width="10" height="10" fill="${COLORS[si % COLORS.length]}"/><text x="${L + si * 150 + 14}" y="${H - 19}">${se.label}</text>`; });
  writeFileSync(join(outDir, "charts", file), s + "</svg>\n");
}
const gNames = MODELS.map(name);
const ev = (m, variant, k) => evaluateScores[`${m}|${variant}`].m[k];
barChart("detection_blind.svg", "Detection · model decides alone (blind)", ["Rules", ...gNames], [
  { label: "Recall", values: [evaluateScores.rules.m.recall, ...MODELS.map((m) => ev(m, "blind", "recall"))] },
  { label: "Precision", values: [evaluateScores.rules.m.precision, ...MODELS.map((m) => ev(m, "blind", "precision"))] },
  { label: "Critical recall", values: [evaluateScores.rules.m.criticalRecall, ...MODELS.map((m) => ev(m, "blind", "criticalRecall"))] },
  { label: "FPR", values: [evaluateScores.rules.m.fpr, ...MODELS.map((m) => ev(m, "blind", "fpr"))] },
], { note: "Positive = level ≥ 2. Borderline excluded." });
barChart("detection_anchored.svg", "Detection · production prompt (rule level as anchor)", ["Rules", ...gNames], [
  { label: "Recall", values: [evaluateScores.rules.m.recall, ...MODELS.map((m) => ev(m, "anchored", "recall"))] },
  { label: "Precision", values: [evaluateScores.rules.m.precision, ...MODELS.map((m) => ev(m, "anchored", "precision"))] },
  { label: "Appropriate level", values: [evaluateScores.rules.m.appropriate, ...MODELS.map((m) => ev(m, "anchored", "appropriate"))] },
  { label: "FPR", values: [evaluateScores.rules.m.fpr, ...MODELS.map((m) => ev(m, "anchored", "fpr"))] },
], { note: "recommendedLevel under the production prompt, which includes the rule decision." });
barChart("reliability.svg", "Structured-output reliability (all endpoints)", gNames, [
  { label: "1st-attempt JSON", values: MODELS.map((m) => relAll[m].firstJsonValid) },
  { label: "1st-attempt schema", values: MODELS.map((m) => relAll[m].firstSchemaValid) },
  { label: "Final valid", values: MODELS.map((m) => relAll[m].finalValid) },
]);
barChart("tasks.svg", "Task quality by endpoint", ["Rules", ...gNames], [
  { label: "Socratic quality", values: ["rules", ...MODELS].map((m) => socraticScores[m].m.quality) },
  { label: "Policy exact", values: ["rules", ...MODELS].map((m) => policyScores[m].m.exact) },
  { label: "Copilot success", values: ["rules", ...MODELS].map((m) => investigateScores[m].m.success) },
  { label: "Signal recall", values: [evaluateScores.rules.m.signalRecall, ...MODELS.map((m) => ev(m, "blind", "signalRecall"))] },
]);
const latMax = Math.max(...MODELS.flatMap((m) => [rel[m].evaluate.latencyP95, rel[m].investigate.latencyP95 ?? 0])) / 1000;
barChart("latency.svg", "Latency (seconds)", gNames, [
  { label: "Smoke p50", values: MODELS.map((m) => (smokeStats[m].p50 ?? 0) / 1000) },
  { label: "Evaluate p50", values: MODELS.map((m) => rel[m].evaluate.latencyP50 / 1000) },
  { label: "Evaluate p95", values: MODELS.map((m) => rel[m].evaluate.latencyP95 / 1000) },
  { label: "Copilot p95", values: MODELS.map((m) => (rel[m].investigate.latencyP95 ?? 0) / 1000) },
], { max: Math.ceil(latMax), percent: false });
const costMax = Math.max(...MODELS.map((m) => relAll[m].costPer1k));
barChart("cost.svg", "Estimated cost per 1,000 requests (USD, list price)", gNames, [
  { label: "All endpoints, this mix", values: MODELS.map((m) => relAll[m].costPer1k) },
  { label: "Evaluate only", values: MODELS.map((m) => rel[m].evaluate.costPerRequest * 1000) },
], { max: Math.ceil(costMax * 10) / 10 || 1, percent: false });

// ---------- metrics.json ----------
const strip = (o) => JSON.parse(JSON.stringify(o, (k, val) => (k === "r" || k === "rows" ? undefined : typeof val === "number" ? r3(val) ?? val : val)));
const metrics = {
  runId, run, models: MODELS,
  evaluate: Object.fromEntries(Object.entries(evaluateScores).map(([k, s]) => [k, strip(s.m)])),
  socratic: Object.fromEntries(Object.entries(socraticScores).map(([k, s]) => [k, strip(s.m)])),
  policy: Object.fromEntries(Object.entries(policyScores).map(([k, s]) => [k, strip(s.m)])),
  investigate: Object.fromEntries(Object.entries(investigateScores).map(([k, s]) => [k, strip(s.m)])),
  reliability: strip(rel), reliabilityAll: strip(relAll), smoke: strip(smokeStats),
  totalCostUsd: r3(results.reduce((s, r) => s + (r.costUsd ?? 0), 0) + smoke.reduce((s, r) => s + (r.costUsd ?? 0), 0)),
  rowCounts: { results: results.length, smoke: smoke.length, skipped: rows.filter((r) => r.skipped).length },
};
writeFileSync(join(outDir, "metrics.json"), JSON.stringify(metrics, null, 1));

// Console summary for the operator.
const line = (cols) => cols.map((c, i) => String(c).padEnd(i ? 9 : 22)).join("");
console.log(`run ${runId}  results=${results.length} smoke=${smoke.length} cost=$${fmt(metrics.totalCostUsd, 4)}`);
console.log(line(["system", "recall", "prec", "F1", "crit", "FPR", "approp", "fallbk"]));
for (const sys of evalSystems()) {
  const e = evaluateScores[sys.key].m;
  console.log(line([name(sys.model) + (sys.model === "rules" ? "" : " " + sys.variant), fmt(e.recall), fmt(e.precision), fmt(e.f1), fmt(e.criticalRecall), fmt(e.fpr), fmt(e.appropriate), fmt(e.fallbackRate)]));
}
console.log(line(["system", "soc.q", "pol.ex", "cop.ok", "1stJSON", "final", "retry", "$/1k"]));
for (const m of ["rules", ...MODELS]) {
  const ra = relAll[m] ?? {};
  console.log(line([name(m), fmt(socraticScores[m].m.quality), fmt(policyScores[m].m.exact), fmt(investigateScores[m].m.success), fmt(ra.firstJsonValid), fmt(ra.finalValid), fmt(ra.retryRate), fmt(ra.costPer1k, 3)]));
}
