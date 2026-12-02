# Confusion matrices · /api/evaluate

Run `pooled-P0`. Rows are expected, columns are predicted. Positive = intervention level ≥ 2. Borderline cases are excluded from the binary matrix and included in the level matrix. When a model call fails, the rule level is used (what production shows).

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
| Fraud | 59 | 4 |
| Legitimate | 12 | 15 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 12 | 10 | 2 |
| 1 | 0 | 7 | 6 | 0 |
| 2 | 0 | 4 | 47 | 6 |
| 3 | 0 | 0 | 6 | 0 |

## Nova Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 61 | 2 |
| Legitimate | 23 | 4 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 3 | 19 | 2 |
| 1 | 0 | 3 | 10 | 0 |
| 2 | 0 | 2 | 51 | 4 |
| 3 | 0 | 0 | 2 | 4 |

## Nova Pro · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 63 | 0 |
| Legitimate | 9 | 18 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 8 | 8 | 6 | 2 |
| 1 | 1 | 1 | 11 | 0 |
| 2 | 0 | 0 | 18 | 39 |
| 3 | 0 | 0 | 1 | 5 |

## Nova 2 Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 63 | 0 |
| Legitimate | 23 | 4 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 4 | 18 | 2 |
| 1 | 0 | 0 | 12 | 1 |
| 2 | 0 | 0 | 14 | 43 |
| 3 | 0 | 0 | 1 | 5 |

## Nova Micro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 59 | 4 |
| Legitimate | 12 | 15 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 13 | 9 | 2 |
| 1 | 0 | 8 | 5 | 0 |
| 2 | 0 | 4 | 52 | 1 |
| 3 | 0 | 0 | 6 | 0 |

## Nova Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 27 | 36 |
| Legitimate | 7 | 20 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 12 | 5 | 5 | 2 |
| 1 | 1 | 11 | 1 | 0 |
| 2 | 0 | 33 | 24 | 0 |
| 3 | 0 | 3 | 3 | 0 |

## Nova Pro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 63 | 0 |
| Legitimate | 11 | 16 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 13 | 2 | 7 | 2 |
| 1 | 0 | 3 | 10 | 0 |
| 2 | 0 | 0 | 47 | 10 |
| 3 | 0 | 0 | 6 | 0 |

## Nova 2 Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 62 | 1 |
| Legitimate | 20 | 7 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 7 | 15 | 2 |
| 1 | 0 | 0 | 13 | 0 |
| 2 | 0 | 0 | 40 | 17 |
| 3 | 0 | 1 | 4 | 1 |
