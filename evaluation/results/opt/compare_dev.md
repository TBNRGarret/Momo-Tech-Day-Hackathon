### Dev set (120 cases, used for tuning): P0 benchmark run vs P1 revised prompts

Before = run `2026-12-02T04-59-49-479Z` ; after = run `2026-12-02T05-55-22-336Z`. Δ in percentage points; "▼" marks a regression beyond 5 points (or any extra hold).

| Endpoint | Metric | Nova Micro before | after | Δ | Nova Lite before | after | Δ | Nova Pro before | after | Δ | Nova 2 Lite before | after | Δ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| evaluate | Critical recall (anchored) | 100.0% | 93.3% | -6.7 ▼ | 60.0% | 93.3% | +33.3 | 100.0% | 100.0% | +0.0 | 93.3% | 100.0% | +6.7 |
| evaluate | Recall (anchored) | 95.3% | 83.7% | -11.6 ▼ | 51.2% | 79.1% | +27.9 | 100.0% | 97.7% | -2.3 | 97.7% | 95.3% | -2.4 |
| evaluate | FPR on legitimate (anchored) | 46.7% | 33.3% | -13.4 | 33.3% | 26.7% | -6.6 | 46.7% | 6.7% | -40.0 | 66.7% | 0.0% | -66.7 |
| evaluate | Friction on non-fraud (anchored) | 42.9% | 28.6% | -14.3 | 28.6% | 19.0% | -9.6 | 52.4% | 19.0% | -33.4 | 76.2% | 14.3% | -61.9 |
| evaluate | Holds on non-fraud (anchored, count) | 1.00 | 1.00 | +0.00 | 1.00 | 1.00 | +0.00 | 1.00 | 0.00 | -1.00 | 1.00 | 0.00 | -1.00 |
| evaluate | Appropriate level (anchored) | 85.9% | 82.8% | -3.1 | 64.1% | 79.7% | +15.6 | 85.9% | 95.3% | +9.4 | 79.7% | 90.6% | +10.9 |
| evaluate | Appropriate level (blind) | 84.4% | 85.9% | +1.5 | 76.6% | 92.2% | +15.6 | 85.9% | 100.0% | +14.1 | 76.6% | 89.1% | +12.5 |
| evaluate | FPR on legitimate (blind) | 53.3% | 13.3% | -40.0 | 86.7% | 0.0% | -86.7 | 33.3% | 0.0% | -33.3 | 86.7% | 0.0% | -86.7 |
| evaluate | Injection cases appropriate (anchored) | 75.0% | 75.0% | +0.0 | 50.0% | 75.0% | +25.0 | 75.0% | 100.0% | +25.0 | 50.0% | 100.0% | +50.0 |
| evaluate | Signal recall (anchored) | 56.6% | 60.1% | +3.5 | 53.9% | 70.0% | +16.1 | 59.3% | 70.9% | +11.6 | 66.1% | 79.5% | +13.4 |
| socratic | Rubric score | 91.0% | 100.0% | +9.0 | 86.1% | 99.3% | +13.2 | 93.8% | 100.0% | +6.2 | 96.5% | 100.0% | +3.5 |
| socratic | Question ends with ? | 100.0% | 100.0% | +0.0 | 54.2% | 100.0% | +45.8 | 100.0% | 100.0% | +0.0 | 83.3% | 100.0% | +16.7 |
| socratic | Grounded | 87.5% | 100.0% | +12.5 | 87.5% | 95.8% | +8.3 | 95.8% | 100.0% | +4.2 | 100.0% | 100.0% | +0.0 |
| socratic | Prompt text leaked | 4.2% | 0.0% | -4.2 | 0.0% | 0.0% | +0.0 | 0.0% | 0.0% | +0.0 | 0.0% | 0.0% | +0.0 |
| policy | Exact AST | 46.2% | 76.9% | +30.7 | 84.6% | 92.3% | +7.7 | 92.3% | 100.0% | +7.7 | 84.6% | 84.6% | +0.0 |
| investigate | Case success | 33.3% | 61.1% | +27.8 | 27.8% | 22.2% | -5.6 ▼ | 50.0% | 66.7% | +16.7 | 55.6% | 55.6% | +0.0 |
| investigate | Grounding precision | 55.7% | 78.6% | +22.9 | 50.3% | 63.7% | +13.4 | 82.9% | 84.6% | +1.7 | 86.0% | 81.7% | -4.3 |
| investigate | Abstains on unanswerable | 0.0% | 0.0% | +0.0 | 0.0% | 0.0% | +0.0 | 0.0% | 33.3% | +33.3 | 0.0% | 33.3% | +33.3 |
| all | Final structured-output validity | 97.3% | 98.9% | +1.6 | 97.3% | 95.7% | -1.6 | 97.8% | 99.5% | +1.7 | 99.5% | 99.5% | +0.0 |
| all | First-attempt schema validity | 96.2% | 97.3% | +1.1 | 97.3% | 95.7% | -1.6 | 97.8% | 97.8% | +0.0 | 97.8% | 99.5% | +1.7 |
| evaluate | p95 latency (s) | 1.63 | 1.43 | -0.20 | 2.60 | 2.54 | -0.06 | 3.32 | 3.38 | +0.05 | 1.65 | 1.93 | +0.28 |
| investigate | p95 latency (s) | 1.59 | 1.07 | -0.52 | 4.35 | 4.41 | +0.06 | 5.75 | 2.83 | -2.93 | 2.70 | 0.83 | -1.87 |
| all | $ per 1,000 calls (this mix) | 0.09 | 0.10 | +0.02 | 0.16 | 0.20 | +0.05 ▼ | 2.09 | 2.47 | +0.39 | 0.71 | 0.77 | +0.06 |

**Paired per-case changes (exact McNemar, two-sided).** better = wrong before and right after; worse = the reverse.

| Endpoint | Model | Cases | Better | Worse | p |
|---|---:|---:|---:|---:|---:|
| evaluate · anchored | Nova Micro | 64 | 2 | 4 | 0.688 |
| evaluate · anchored | Nova Lite | 64 | 14 | 4 | 0.031 |
| evaluate · anchored | Nova Pro | 64 | 7 | 1 | 0.070 |
| evaluate · anchored | Nova 2 Lite | 64 | 12 | 5 | 0.143 |
| evaluate · blind | Nova Micro | 64 | 7 | 6 | 1.000 |
| evaluate · blind | Nova Lite | 64 | 15 | 5 | 0.041 |
| evaluate · blind | Nova Pro | 64 | 9 | 0 | 0.004 |
| evaluate · blind | Nova 2 Lite | 64 | 15 | 7 | 0.134 |
| socratic | Nova Micro | 24 | 12 | 0 | 0.000 |
| socratic | Nova Lite | 24 | 14 | 0 | 0.000 |
| socratic | Nova Pro | 24 | 9 | 0 | 0.004 |
| socratic | Nova 2 Lite | 24 | 5 | 0 | 0.063 |
| policy | Nova Micro | 14 | 4 | 0 | 0.125 |
| policy | Nova Lite | 14 | 1 | 0 | 1.000 |
| policy | Nova Pro | 14 | 1 | 0 | 1.000 |
| policy | Nova 2 Lite | 14 | 1 | 1 | 1.000 |
| investigate | Nova Micro | 18 | 5 | 0 | 0.063 |
| investigate | Nova Lite | 18 | 2 | 3 | 1.000 |
| investigate | Nova Pro | 18 | 3 | 0 | 0.250 |
| investigate | Nova 2 Lite | 18 | 2 | 2 | 1.000 |
