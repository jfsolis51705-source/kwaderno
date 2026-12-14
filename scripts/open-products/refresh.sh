#!/bin/sh
# Monthly: refresh KELSON's offline barcode lists (Mobius Product Graph) from Open Food Facts (ODbL).
# Run from the repository root: sh scripts/open-products/refresh.sh
set -e
cd data/open-products
python3 -I ../../scripts/open-products/offdump.py philippines ph-products.jsonl
python3 -I ../../scripts/open-products/offdump.py indonesia id-products.jsonl
cd ../..
python3 -I scripts/open-products/build_gs1.py
echo "Done. Publish the app with demo/gs1/ph.json and demo/gs1/id.json."
