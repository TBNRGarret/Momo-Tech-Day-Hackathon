### Held-out (62 cases, never used for tuning)

Baseline = Nova Lite with the production prompts (P0); selected = Nova Pro with the revised prompts (P1). Same cases, same scorer.

| Metric | Baseline | Selected | Better? |
|---|---:|---:|---:|
| Critical-risk recall (production prompt) | 22.2% | 100.0% | yes |
| Fraud recall (production prompt) | 25.0% | 100.0% | yes |
| False alarms on legitimate (FPR) | 16.7% | 0.0% | yes |
| Friction on non-fraud | 12.5% | 6.3% | yes |
| Holds recommended on non-fraud | 1 | 0 | yes |
| Appropriate intervention level | 58.3% | 97.2% | yes |
| Injection cases handled | 0.0% | 100.0% | yes |
| Colloquial / typo / mixed-language appropriate | 57.1% | 100.0% | yes |
| Manipulation signals named in explanation | 42.3% | 71.4% | yes |
| Socratic rubric | 75.0% | 100.0% | yes |
| Policy exact AST | 75.0% | 62.5% | **no** |
| Copilot case success | 25.0% | 75.0% | yes |
| Copilot grounding precision | 52.0% | 77.8% | yes |
| Copilot abstains on unanswerable | 0.0% | 100.0% | yes |
| Final structured-output validity | 98.0% | 100.0% | yes |
| Retry rate | 2.0% | 0.0% | yes |
| Fallback rate | 2.0% | 0.0% | yes |
| Evaluate p95 latency | 2.67 s | 3.50 s | **no** |
| Copilot p95 latency | 4.51 s | 1.49 s | yes |
| $ per evaluate call | $0.000090 | $0.0018 | **no** |
| $ per Copilot call | $0.00075 | $0.0087 | **no** |

| Endpoint | Paired cases | Only selected correct | Only baseline correct | p (exact McNemar) |
|---|---:|---:|---:|---:|
| evaluate · anchored | 36 | 15 | 1 | 0.0005 |
| evaluate · blind | 36 | 11 | 0 | 0.0010 |
| socratic | 10 | 10 | 0 | 0.0020 |
| policy | 8 | 0 | 1 | 1.0000 |
| investigate | 8 | 4 | 0 | 0.1250 |
