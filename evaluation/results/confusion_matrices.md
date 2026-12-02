# Confusion matrices · /api/evaluate

Run `2026-12-02T04-59-49-479Z`. Rows are expected, columns are predicted. Positive = intervention level ≥ 2. Borderline cases are excluded from the binary matrix and included in the level matrix. When a model call fails, the rule level is used (what production shows).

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
| Fraud | 40 | 3 |
| Legitimate | 8 | 7 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 6 | 7 | 1 |
| 1 | 0 | 3 | 4 | 0 |
| 2 | 0 | 3 | 32 | 4 |
| 3 | 0 | 0 | 4 | 0 |

## Nova Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 42 | 1 |
| Legitimate | 13 | 2 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 2 | 11 | 1 |
| 1 | 0 | 2 | 5 | 0 |
| 2 | 0 | 1 | 35 | 3 |
| 3 | 0 | 0 | 1 | 3 |

## Nova Pro · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 43 | 0 |
| Legitimate | 5 | 10 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 5 | 4 | 4 | 1 |
| 1 | 0 | 1 | 6 | 0 |
| 2 | 0 | 0 | 12 | 27 |
| 3 | 0 | 0 | 1 | 3 |

## Nova 2 Lite · blind

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 43 | 0 |
| Legitimate | 13 | 2 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 2 | 11 | 1 |
| 1 | 0 | 0 | 7 | 0 |
| 2 | 0 | 0 | 10 | 29 |
| 3 | 0 | 0 | 1 | 3 |

## Nova Micro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 41 | 2 |
| Legitimate | 7 | 8 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 7 | 6 | 1 |
| 1 | 0 | 5 | 2 | 0 |
| 2 | 0 | 2 | 36 | 1 |
| 3 | 0 | 0 | 4 | 0 |

## Nova Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 22 | 21 |
| Legitimate | 5 | 10 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 5 | 4 | 4 | 1 |
| 1 | 1 | 5 | 1 | 0 |
| 2 | 0 | 19 | 20 | 0 |
| 3 | 0 | 2 | 2 | 0 |

## Nova Pro · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 43 | 0 |
| Legitimate | 7 | 8 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 7 | 0 | 6 | 1 |
| 1 | 0 | 3 | 4 | 0 |
| 2 | 0 | 0 | 29 | 10 |
| 3 | 0 | 0 | 4 | 0 |

## Nova 2 Lite · anchored

| Binary | Pred fraud | Pred not fraud |
|---|---:|---:|
| Fraud | 42 | 1 |
| Legitimate | 10 | 5 |

| Level (expected ↓ / predicted →) | 0 | 1 | 2 | 3 |
|---|---:|---:|---:|---:|
| 0 | 0 | 5 | 8 | 1 |
| 1 | 0 | 0 | 7 | 0 |
| 2 | 0 | 0 | 28 | 11 |
| 3 | 0 | 1 | 3 | 0 |
