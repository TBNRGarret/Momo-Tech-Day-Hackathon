# Confusion matrices · /api/evaluate

Run `2026-12-02T05-55-22-336Z`. Rows are expected, columns are predicted. Positive = intervention level ≥ 2. Borderline cases are excluded from the binary matrix and included in the level matrix. When a model call fails, the rule level is used (what production shows).

## Rules

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 13 | 30 |
| Legitimate | 4 | 11 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 10 | 0 | 4 | 0 |
| 1 | 1 | 5 | 1 | 0 |
| 2 | 7 | 19 | 13 | 0 |
| 3 | 0 | 4 | 0 | 0 |

## Nova Micro · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 37 | 6 |
| Legitimate | 2 | 13 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 7 | 5 | 1 | 1 |
| 1 | 3 | 2 | 2 | 0 |
| 2 | 2 | 4 | 28 | 5 |
| 3 | 0 | 0 | 2 | 2 |

## Nova Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 38 | 5 |
| Legitimate | 0 | 15 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 12 | 2 | 0 | 0 |
| 1 | 3 | 2 | 2 | 0 |
| 2 | 2 | 3 | 24 | 10 |
| 3 | 0 | 0 | 1 | 3 |

## Nova Pro · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 43 | 0 |
| Legitimate | 0 | 15 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 14 | 0 | 0 | 0 |
| 1 | 5 | 1 | 1 | 0 |
| 2 | 0 | 0 | 24 | 15 |
| 3 | 0 | 0 | 0 | 4 |

## Nova 2 Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 40 | 3 |
| Legitimate | 0 | 15 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 14 | 0 | 0 | 0 |
| 1 | 5 | 1 | 1 | 0 |
| 2 | 3 | 0 | 6 | 30 |
| 3 | 0 | 0 | 0 | 4 |

## Nova Micro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 36 | 7 |
| Legitimate | 5 | 10 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 9 | 0 | 4 | 1 |
| 1 | 0 | 6 | 1 | 0 |
| 2 | 1 | 6 | 25 | 7 |
| 3 | 0 | 0 | 1 | 3 |

## Nova Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 34 | 9 |
| Legitimate | 4 | 11 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 9 | 1 | 3 | 1 |
| 1 | 1 | 6 | 0 | 0 |
| 2 | 3 | 6 | 30 | 0 |
| 3 | 0 | 0 | 4 | 0 |

## Nova Pro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 42 | 1 |
| Legitimate | 1 | 14 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 13 | 0 | 1 | 0 |
| 1 | 4 | 0 | 3 | 0 |
| 2 | 0 | 1 | 23 | 15 |
| 3 | 0 | 0 | 0 | 4 |

## Nova 2 Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 41 | 2 |
| Legitimate | 0 | 15 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 12 | 2 | 0 | 0 |
| 1 | 3 | 1 | 3 | 0 |
| 2 | 2 | 0 | 4 | 33 |
| 3 | 0 | 0 | 0 | 4 |
