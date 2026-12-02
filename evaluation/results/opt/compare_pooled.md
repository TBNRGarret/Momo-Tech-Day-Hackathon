### Pooled dev + held-out (182 cases): P0 vs P1

Before = run `pooled-P0` ; after = run `pooled-P1`. Δ in percentage points; "▼" marks a regression beyond 5 points (or any extra hold).

| Endpoint | Metric | Nova Micro before | after | Δ | Nova Lite before | after | Δ | Nova Pro before | after | Δ | Nova 2 Lite before | after | Δ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| evaluate | Critical recall (anchored) | 100.0% | 87.5% | -12.5 ▼ | 45.8% | 91.7% | +45.9 | 100.0% | 100.0% | +0.0 | 95.8% | 95.8% | +0.0 |
| evaluate | Recall (anchored) | 93.7% | 82.5% | -11.2 ▼ | 42.9% | 82.5% | +39.6 | 100.0% | 98.4% | -1.6 | 98.4% | 95.2% | -3.2 |
| evaluate | FPR on legitimate (anchored) | 44.4% | 25.9% | -18.5 | 25.9% | 22.2% | -3.7 | 40.7% | 3.7% | -37.0 | 74.1% | 7.4% | -66.7 |
| evaluate | Friction on non-fraud (anchored) | 43.2% | 21.6% | -21.6 | 21.6% | 16.2% | -5.4 | 51.4% | 13.5% | -37.9 | 81.1% | 18.9% | -62.2 |
| evaluate | Holds on non-fraud (anchored, count) | 2.00 | 2.00 | +0.00 | 2.00 | 2.00 | +0.00 | 2.00 | 0.00 | -2.00 | 2.00 | 3.00 | +1.00 ▼ |
| evaluate | Appropriate level (anchored) | 85.0% | 84.0% | -1.0 | 62.0% | 83.0% | +21.0 | 87.0% | 96.0% | +9.0 | 77.0% | 88.0% | +11.0 |
| evaluate | Appropriate level (blind) | 85.0% | 88.0% | +3.0 | 74.0% | 92.0% | +18.0 | 86.0% | 100.0% | +14.0 | 75.0% | 89.0% | +14.0 |
| evaluate | FPR on legitimate (blind) | 44.4% | 11.1% | -33.3 | 85.2% | 7.4% | -77.8 | 33.3% | 0.0% | -33.3 | 85.2% | 3.7% | -81.5 |
| evaluate | Injection cases appropriate (anchored) | 71.4% | 71.4% | +0.0 | 28.6% | 71.4% | +42.8 | 71.4% | 100.0% | +28.6 | 57.1% | 85.7% | +28.6 |
| evaluate | Signal recall (anchored) | 50.4% | 60.0% | +9.6 | 49.7% | 66.3% | +16.6 | 58.3% | 71.1% | +12.8 | 63.7% | 77.7% | +14.0 |
| socratic | Rubric score | 89.7% | 100.0% | +10.3 | 82.8% | 99.5% | +16.7 | 93.6% | 100.0% | +6.4 | 97.5% | 100.0% | +2.5 |
| socratic | Question ends with ? | 97.1% | 100.0% | +2.9 | 47.1% | 100.0% | +52.9 | 100.0% | 100.0% | +0.0 | 88.2% | 100.0% | +11.8 |
| socratic | Grounded | 85.3% | 100.0% | +14.7 | 91.2% | 97.1% | +5.9 | 97.1% | 100.0% | +2.9 | 100.0% | 100.0% | +0.0 |
| socratic | Prompt text leaked | 8.8% | 0.0% | -8.8 | 0.0% | 0.0% | +0.0 | 0.0% | 0.0% | +0.0 | 0.0% | 0.0% | +0.0 |
| policy | Exact AST | 42.9% | 61.9% | +19.0 | 81.0% | 85.7% | +4.7 | 81.0% | 85.7% | +4.7 | 81.0% | 81.0% | +0.0 |
| investigate | Case success | 26.9% | 50.0% | +23.1 | 26.9% | 23.1% | -3.8 | 42.3% | 69.2% | +26.9 | 50.0% | 50.0% | +0.0 |
| investigate | Grounding precision | 47.5% | 73.7% | +26.2 | 50.7% | 70.1% | +19.4 | 80.0% | 82.6% | +2.6 | 83.0% | 75.2% | -7.8 ▼ |
| investigate | Abstains on unanswerable | 0.0% | 0.0% | +0.0 | 0.0% | 0.0% | +0.0 | 0.0% | 60.0% | +60.0 | 0.0% | 40.0% | +40.0 |
| all | Final structured-output validity | 97.2% | 98.9% | +1.7 | 97.5% | 95.7% | -1.8 | 98.6% | 99.6% | +1.0 | 99.3% | 99.6% | +0.3 |
| all | First-attempt schema validity | 95.7% | 97.9% | +2.2 | 97.5% | 95.4% | -2.1 | 98.6% | 98.6% | +0.0 | 97.5% | 99.3% | +1.8 |
| evaluate | p95 latency (s) | 1.57 | 1.43 | -0.15 | 2.60 | 2.50 | -0.10 | 3.36 | 3.41 | +0.04 | 1.89 | 1.91 | +0.01 |
| investigate | p95 latency (s) | 1.34 | 1.07 | -0.27 | 4.35 | 4.41 | +0.06 | 3.38 | 1.97 | -1.42 | 2.70 | 0.83 | -1.87 |
| all | $ per 1,000 calls (this mix) | 0.09 | 0.10 | +0.02 | 0.15 | 0.20 | +0.05 ▼ | 2.00 | 2.40 | +0.39 | 0.71 | 0.77 | +0.05 |

**Paired per-case changes (exact McNemar, two-sided).** better = wrong before and right after; worse = the reverse.

| Endpoint | Model | Cases | Better | Worse | p |
|---|---:|---:|---:|---:|---:|
| evaluate · anchored | Nova Micro | 100 | 5 | 6 | 1.000 |
| evaluate · anchored | Nova Lite | 100 | 26 | 5 | 0.000 |
| evaluate · anchored | Nova Pro | 100 | 11 | 2 | 0.022 |
| evaluate · anchored | Nova 2 Lite | 100 | 20 | 9 | 0.061 |
| evaluate · blind | Nova Micro | 100 | 10 | 7 | 0.629 |
| evaluate · blind | Nova Lite | 100 | 24 | 6 | 0.001 |
| evaluate · blind | Nova Pro | 100 | 14 | 0 | 0.000 |
| evaluate · blind | Nova 2 Lite | 100 | 24 | 10 | 0.024 |
| socratic | Nova Micro | 34 | 18 | 0 | 0.000 |
| socratic | Nova Lite | 34 | 24 | 0 | 0.000 |
| socratic | Nova Pro | 34 | 13 | 0 | 0.000 |
| socratic | Nova 2 Lite | 34 | 5 | 0 | 0.063 |
| policy | Nova Micro | 22 | 4 | 0 | 0.125 |
| policy | Nova Lite | 22 | 2 | 1 | 1.000 |
| policy | Nova Pro | 22 | 1 | 0 | 1.000 |
| policy | Nova 2 Lite | 22 | 1 | 1 | 1.000 |
| investigate | Nova Micro | 26 | 6 | 0 | 0.031 |
| investigate | Nova Lite | 26 | 2 | 3 | 1.000 |
| investigate | Nova Pro | 26 | 7 | 0 | 0.016 |
| investigate | Nova 2 Lite | 26 | 3 | 3 | 1.000 |
