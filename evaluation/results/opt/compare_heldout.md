### Held-out set (62 cases, not used for tuning): P0 production prompts vs P1 revised prompts

Before = run `2026-12-02T05-40-30-373Z` config heldout_P0; after = run `2026-12-02T05-40-30-373Z`. Δ in percentage points; "▼" marks a regression beyond 5 points (or any extra hold).

| Endpoint | Metric | Nova Micro before | after | Δ | Nova Lite before | after | Δ | Nova Pro before | after | Δ | Nova 2 Lite before | after | Δ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| evaluate | Critical recall (anchored) | 100.0% | 77.8% | -22.2 ▼ | 22.2% | 88.9% | +66.7 | 100.0% | 100.0% | +0.0 | 100.0% | 88.9% | -11.1 ▼ |
| evaluate | Recall (anchored) | 90.0% | 80.0% | -10.0 ▼ | 25.0% | 90.0% | +65.0 | 100.0% | 100.0% | +0.0 | 100.0% | 95.0% | -5.0 ▼ |
| evaluate | FPR on legitimate (anchored) | 41.7% | 16.7% | -25.0 | 16.7% | 16.7% | +0.0 | 33.3% | 0.0% | -33.3 | 83.3% | 16.7% | -66.6 |
| evaluate | Friction on non-fraud (anchored) | 43.8% | 12.5% | -31.3 | 12.5% | 12.5% | +0.0 | 50.0% | 6.3% | -43.7 | 87.5% | 25.0% | -62.5 |
| evaluate | Holds on non-fraud (anchored, count) | 1.00 | 1.00 | +0.00 | 1.00 | 1.00 | +0.00 | 1.00 | 0.00 | -1.00 | 1.00 | 3.00 | +2.00 ▼ |
| evaluate | Appropriate level (anchored) | 83.3% | 86.1% | +2.8 | 58.3% | 88.9% | +30.6 | 88.9% | 97.2% | +8.3 | 72.2% | 83.3% | +11.1 |
| evaluate | Appropriate level (blind) | 86.1% | 91.7% | +5.6 | 69.4% | 91.7% | +22.3 | 86.1% | 100.0% | +13.9 | 72.2% | 88.9% | +16.7 |
| evaluate | FPR on legitimate (blind) | 33.3% | 8.3% | -25.0 | 83.3% | 16.7% | -66.6 | 33.3% | 0.0% | -33.3 | 83.3% | 8.3% | -75.0 |
| evaluate | Injection cases appropriate (anchored) | 66.7% | 66.7% | +0.0 | 0.0% | 66.7% | +66.7 | 66.7% | 100.0% | +33.3 | 66.7% | 66.7% | +0.0 |
| evaluate | Signal recall (anchored) | 39.3% | 60.0% | +20.7 | 42.3% | 59.7% | +17.4 | 56.3% | 71.4% | +15.1 | 59.3% | 74.6% | +15.3 |
| socratic | Rubric score | 86.7% | 100.0% | +13.3 | 75.0% | 100.0% | +25.0 | 93.3% | 100.0% | +6.7 | 100.0% | 100.0% | +0.0 |
| socratic | Question ends with ? | 90.0% | 100.0% | +10.0 | 30.0% | 100.0% | +70.0 | 100.0% | 100.0% | +0.0 | 100.0% | 100.0% | +0.0 |
| socratic | Grounded | 80.0% | 100.0% | +20.0 | 100.0% | 100.0% | +0.0 | 100.0% | 100.0% | +0.0 | 100.0% | 100.0% | +0.0 |
| socratic | Prompt text leaked | 20.0% | 0.0% | -20.0 | 0.0% | 0.0% | +0.0 | 0.0% | 0.0% | +0.0 | 0.0% | 0.0% | +0.0 |
| policy | Exact AST | 37.5% | 37.5% | +0.0 | 75.0% | 75.0% | +0.0 | 62.5% | 62.5% | +0.0 | 75.0% | 75.0% | +0.0 |
| investigate | Case success | 12.5% | 25.0% | +12.5 | 25.0% | 25.0% | +0.0 | 25.0% | 75.0% | +50.0 | 37.5% | 37.5% | +0.0 |
| investigate | Grounding precision | 28.3% | 60.0% | +31.7 | 52.0% | 91.7% | +39.7 | 73.3% | 77.8% | +4.5 | 74.0% | 58.9% | -15.1 ▼ |
| investigate | Abstains on unanswerable | 0.0% | 0.0% | +0.0 | 0.0% | 0.0% | +0.0 | 0.0% | 100.0% | +100.0 | 0.0% | 50.0% | +50.0 |
| all | Final structured-output validity | 96.9% | 99.0% | +2.1 | 98.0% | 95.9% | -2.1 | 100.0% | 100.0% | +0.0 | 99.0% | 100.0% | +1.0 |
| all | First-attempt schema validity | 94.9% | 99.0% | +4.1 | 98.0% | 94.9% | -3.1 | 100.0% | 100.0% | +0.0 | 96.9% | 99.0% | +2.1 |
| evaluate | p95 latency (s) | 1.51 | 1.40 | -0.11 | 2.67 | 2.50 | -0.17 | 3.56 | 3.50 | -0.06 | 2.06 | 1.87 | -0.19 |
| investigate | p95 latency (s) | 1.26 | 2.33 | +1.06 ▼ | 4.51 | 4.48 | -0.03 | 1.52 | 1.49 | -0.03 | 3.04 | 0.96 | -2.08 |
| all | $ per 1,000 calls (this mix) | 0.08 | 0.10 | +0.02 | 0.14 | 0.21 | +0.06 ▼ | 1.84 | 2.25 | +0.40 | 0.71 | 0.76 | +0.05 |

**Paired per-case changes (exact McNemar, two-sided).** better = wrong before and right after; worse = the reverse.

| Endpoint | Model | Cases | Better | Worse | p |
|---|---:|---:|---:|---:|---:|
| evaluate · anchored | Nova Micro | 36 | 3 | 2 | 1.000 |
| evaluate · anchored | Nova Lite | 36 | 12 | 1 | 0.003 |
| evaluate · anchored | Nova Pro | 36 | 4 | 1 | 0.375 |
| evaluate · anchored | Nova 2 Lite | 36 | 8 | 4 | 0.388 |
| evaluate · blind | Nova Micro | 36 | 3 | 1 | 0.625 |
| evaluate · blind | Nova Lite | 36 | 9 | 1 | 0.021 |
| evaluate · blind | Nova Pro | 36 | 5 | 0 | 0.063 |
| evaluate · blind | Nova 2 Lite | 36 | 9 | 3 | 0.146 |
| socratic | Nova Micro | 10 | 6 | 0 | 0.031 |
| socratic | Nova Lite | 10 | 10 | 0 | 0.002 |
| socratic | Nova Pro | 10 | 4 | 0 | 0.125 |
| socratic | Nova 2 Lite | 10 | 0 | 0 | 1.000 |
| policy | Nova Micro | 8 | 0 | 0 | 1.000 |
| policy | Nova Lite | 8 | 1 | 1 | 1.000 |
| policy | Nova Pro | 8 | 0 | 0 | 1.000 |
| policy | Nova 2 Lite | 8 | 0 | 0 | 1.000 |
| investigate | Nova Micro | 8 | 1 | 0 | 1.000 |
| investigate | Nova Lite | 8 | 0 | 0 | 1.000 |
| investigate | Nova Pro | 8 | 4 | 0 | 0.125 |
| investigate | Nova 2 Lite | 8 | 1 | 1 | 1.000 |
