# KELSON AI — 1-year simulation

Days: 365 · requests: 10793 · run time: 27.3 s

| Day | Requests | Offline hit | Online AI | Verified | Correct | Retries | Promotions | Rules |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 27 | 18.5% | 3.70% | 22.2% | 29.6% | 0 | 0 | 20 |
| 30 | 822 | 41.4% | 4.87% | 46.0% | 56.3% | 1 | 127 | 51 |
| 90 | 2585 | 63.2% | 4.99% | 67.9% | 79.0% | 3 | 323 | 90 |
| 180 | 5177 | 71.8% | 4.60% | 76.0% | 86.9% | 4 | 435 | 97 |
| 365 | 10793 | 77.1% | 4.09% | 80.6% | 91.3% | 9 | 658 | 100 |

Final online AI share: **4.09%** (cap 5.00%: OK)
Requests by tier: {'tier_1_rule': 5511, 'tier_2_memory': 2810, 'tier_3_online_ai': 382, 'fallback_escalated': 2090}

Plugins: similarity: plugin sentence-transformers skipped (sentence-transformers not installed (ModuleNotFoundError)); native stays; similarity: using plugin scikit-learn-tfidf; validator: using plugin pydantic-v2; reporter: using plugin rich
