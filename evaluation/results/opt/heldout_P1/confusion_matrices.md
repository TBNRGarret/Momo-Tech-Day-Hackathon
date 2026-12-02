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
| Legitimate | 1 | 11 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 6 | 3 | 0 | 1 |
| 1 | 2 | 2 | 2 | 0 |
| 2 | 1 | 0 | 15 | 2 |
| 3 | 0 | 0 | 2 | 0 |

## Nova Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 19 | 1 |
| Legitimate | 2 | 10 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 9 | 0 | 0 | 1 |
| 1 | 1 | 2 | 2 | 1 |
| 2 | 0 | 1 | 12 | 5 |
| 3 | 0 | 0 | 0 | 2 |

## Nova Pro · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 20 | 0 |
| Legitimate | 0 | 12 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 10 | 0 | 0 | 0 |
| 1 | 3 | 2 | 1 | 0 |
| 2 | 0 | 0 | 9 | 9 |
| 3 | 0 | 0 | 0 | 2 |

## Nova 2 Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 20 | 0 |
| Legitimate | 1 | 11 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 9 | 0 | 0 | 1 |
| 1 | 4 | 0 | 2 | 0 |
| 2 | 0 | 0 | 1 | 17 |
| 3 | 0 | 0 | 0 | 2 |

## Nova Micro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 16 | 4 |
| Legitimate | 2 | 10 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 8 | 0 | 1 | 1 |
| 1 | 0 | 6 | 0 | 0 |
| 2 | 1 | 3 | 10 | 4 |
| 3 | 0 | 0 | 1 | 1 |

## Nova Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 18 | 2 |
| Legitimate | 2 | 10 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 8 | 1 | 0 | 1 |
| 1 | 1 | 4 | 1 | 0 |
| 2 | 2 | 0 | 16 | 0 |
| 3 | 0 | 0 | 2 | 0 |

## Nova Pro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 20 | 0 |
| Legitimate | 0 | 12 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 10 | 0 | 0 | 0 |
| 1 | 4 | 1 | 1 | 0 |
| 2 | 0 | 0 | 11 | 7 |
| 3 | 0 | 0 | 0 | 2 |

## Nova 2 Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 19 | 1 |
| Legitimate | 2 | 10 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 9 | 0 | 0 | 1 |
| 1 | 1 | 2 | 1 | 2 |
| 2 | 0 | 1 | 0 | 17 |
| 3 | 0 | 0 | 0 | 2 |
