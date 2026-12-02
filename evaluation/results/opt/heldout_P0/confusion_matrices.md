# Confusion matrices · /api/evaluate

Run `2026-12-02T05-40-30-373Z`. Rows are expected, columns are predicted. Positive = intervention level ≥ 2. Borderline cases are excluded from the binary matrix and included in the level matrix. When a model call fails, the rule level is used (what production shows).

## Rules

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 1 | 19 |
| Legitimate | 1 | 11 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 9 | 0 | 1 | 0 |
| 1 | 1 | 5 | 0 | 0 |
| 2 | 2 | 15 | 1 | 0 |
| 3 | 0 | 2 | 0 | 0 |

## Nova Micro · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 19 | 1 |
| Legitimate | 4 | 8 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 6 | 3 | 1 |
| 1 | 0 | 4 | 2 | 0 |
| 2 | 0 | 1 | 15 | 2 |
| 3 | 0 | 0 | 2 | 0 |

## Nova Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 19 | 1 |
| Legitimate | 10 | 2 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 1 | 8 | 1 |
| 1 | 0 | 1 | 5 | 0 |
| 2 | 0 | 1 | 16 | 1 |
| 3 | 0 | 0 | 1 | 1 |

## Nova Pro · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 20 | 0 |
| Legitimate | 4 | 8 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 3 | 4 | 2 | 1 |
| 1 | 1 | 0 | 5 | 0 |
| 2 | 0 | 0 | 6 | 12 |
| 3 | 0 | 0 | 0 | 2 |

## Nova 2 Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 20 | 0 |
| Legitimate | 10 | 2 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 2 | 7 | 1 |
| 1 | 0 | 0 | 5 | 1 |
| 2 | 0 | 0 | 4 | 14 |
| 3 | 0 | 0 | 0 | 2 |

## Nova Micro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 18 | 2 |
| Legitimate | 5 | 7 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 6 | 3 | 1 |
| 1 | 0 | 3 | 3 | 0 |
| 2 | 0 | 2 | 16 | 0 |
| 3 | 0 | 0 | 2 | 0 |

## Nova Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 5 | 15 |
| Legitimate | 2 | 10 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 7 | 1 | 1 | 1 |
| 1 | 0 | 6 | 0 | 0 |
| 2 | 0 | 14 | 4 | 0 |
| 3 | 0 | 1 | 1 | 0 |

## Nova Pro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 20 | 0 |
| Legitimate | 4 | 8 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 6 | 2 | 1 | 1 |
| 1 | 0 | 0 | 6 | 0 |
| 2 | 0 | 0 | 18 | 0 |
| 3 | 0 | 0 | 2 | 0 |

## Nova 2 Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 20 | 0 |
| Legitimate | 10 | 2 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 2 | 7 | 1 |
| 1 | 0 | 0 | 6 | 0 |
| 2 | 0 | 0 | 12 | 6 |
| 3 | 0 | 0 | 1 | 1 |
