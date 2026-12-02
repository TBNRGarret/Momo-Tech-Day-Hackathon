### Pooled dev + held-out (182 cases)

Baseline = Nova Lite with the production prompts (P0); selected = Nova Pro with the revised prompts (P1). Same cases, same scorer.

| Metric | Baseline | Selected | Better? |
|---|---:|---:|---:|
| Critical-risk recall (production prompt) | 45.8% | 100.0% | yes |
| Fraud recall (production prompt) | 42.9% | 98.4% | yes |
| False alarms on legitimate (FPR) | 25.9% | 3.7% | yes |
| Friction on non-fraud | 21.6% | 13.5% | yes |
| Holds recommended on non-fraud | 2 | 0 | yes |
| Appropriate intervention level | 62.0% | 96.0% | yes |
| Injection cases handled | 28.6% | 100.0% | yes |
| Colloquial / typo / mixed-language appropriate | 75.0% | 100.0% | yes |
| Manipulation signals named in explanation | 49.7% | 71.1% | yes |
| Socratic rubric | 82.8% | 100.0% | yes |
| Policy exact AST | 81.0% | 85.7% | yes |
| Copilot case success | 26.9% | 69.2% | yes |
| Copilot grounding precision | 50.7% | 82.6% | yes |
| Copilot abstains on unanswerable | 0.0% | 60.0% | yes |
| Final structured-output validity | 97.5% | 99.6% | yes |
| Retry rate | 2.5% | 1.4% | yes |
| Fallback rate | 2.5% | 0.4% | yes |
| Evaluate p95 latency | 2.60 s | 3.41 s | **no** |
| Copilot p95 latency | 4.35 s | 1.97 s | yes |
| $ per evaluate call | $0.000090 | $0.0018 | **no** |
| $ per Copilot call | $0.00077 | $0.0097 | **no** |

| Endpoint | Paired cases | Only selected correct | Only baseline correct | p (exact McNemar) |
|---|---:|---:|---:|---:|
| evaluate · anchored | 100 | 35 | 1 | 0.0000 |
| evaluate · blind | 100 | 26 | 0 | 0.0000 |
| socratic | 34 | 25 | 0 | 0.0000 |
| policy | 22 | 2 | 1 | 1.0000 |
| investigate | 26 | 12 | 1 | 0.0034 |
