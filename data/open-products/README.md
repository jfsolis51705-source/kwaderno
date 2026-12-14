# Open product database (our own copy)

KELSON's own offline copy of Open Food Facts products, so barcode lookups keep working when their servers are slow or down.

| File | Country | Products |
|---|---|---|
| `ph-products.jsonl` | Philippines | 7,377 unique barcodes |
| `id-products.jsonl` | Indonesia | 7,718 unique barcodes |

One product per line: `code` (GS1 barcode), `product_name`, `brands`, `quantity`, `categories`, `image_front_url`, `countries`, `last_modified_t`.

**Licence:** data © Open Food Facts contributors, Open Database Licence (ODbL); photos CC BY-SA. Credit Open Food Facts wherever this data or a photo is shown. A database KELSON publishes that is built from this copy must also be shared under ODbL.

**Refresh:** run `python3 -I offdump.py philippines ph-products.jsonl` (and `indonesia id-products.jsonl`) from this folder. It skips barcodes already saved. The script lives in `scripts/open-products/offdump.py`.
