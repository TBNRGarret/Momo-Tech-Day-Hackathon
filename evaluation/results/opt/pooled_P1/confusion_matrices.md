# Confusion matrices · /api/evaluate

Run `pooled-P1`. Rows are expected, columns are predicted. Positive = intervention level ≥ 2. Borderline cases are excluded from the binary matrix and included in the level matrix. When a model call fails, the rule level is used (what production shows).

## Rules

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 14 | 49 |
| Legitimate | 5 | 22 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 19 | 0 | 5 | 0 |
| 1 | 2 | 10 | 1 | 0 |
| 2 | 9 | 34 | 14 | 0 |
| 3 | 0 | 6 | 0 | 0 |

## Nova Micro · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 56 | 7 |
| Legitimate | 3 | 24 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 13 | 8 | 1 | 2 |
| 1 | 5 | 4 | 4 | 0 |
| 2 | 3 | 4 | 43 | 7 |
| 3 | 0 | 0 | 4 | 2 |

## Nova Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 57 | 6 |
| Legitimate | 2 | 25 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 21 | 2 | 0 | 1 |
| 1 | 4 | 4 | 4 | 1 |
| 2 | 2 | 4 | 36 | 15 |
| 3 | 0 | 0 | 1 | 5 |

## Nova Pro · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 63 | 0 |
| Legitimate | 0 | 27 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 24 | 0 | 0 | 0 |
| 1 | 8 | 3 | 2 | 0 |
| 2 | 0 | 0 | 33 | 24 |
| 3 | 0 | 0 | 0 | 6 |

## Nova 2 Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 60 | 3 |
| Legitimate | 1 | 26 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 23 | 0 | 0 | 1 |
| 1 | 9 | 1 | 3 | 0 |
| 2 | 3 | 0 | 7 | 47 |
| 3 | 0 | 0 | 0 | 6 |

## Nova Micro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 52 | 11 |
| Legitimate | 7 | 20 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 17 | 0 | 5 | 2 |
| 1 | 0 | 12 | 1 | 0 |
| 2 | 2 | 9 | 35 | 11 |
| 3 | 0 | 0 | 2 | 4 |

## Nova Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 52 | 11 |
| Legitimate | 6 | 21 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 17 | 2 | 3 | 2 |
| 1 | 2 | 10 | 1 | 0 |
| 2 | 5 | 6 | 46 | 0 |
| 3 | 0 | 0 | 6 | 0 |

## Nova Pro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 62 | 1 |
| Legitimate | 1 | 26 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 23 | 0 | 1 | 0 |
| 1 | 8 | 1 | 4 | 0 |
| 2 | 0 | 1 | 34 | 22 |
| 3 | 0 | 0 | 0 | 6 |

## Nova 2 Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 60 | 3 |
| Legitimate | 2 | 25 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 21 | 2 | 0 | 1 |
| 1 | 4 | 3 | 4 | 2 |
| 2 | 2 | 1 | 4 | 50 |
| 3 | 0 | 0 | 0 | 6 |
