# SOP: Product photos from GS1 barcodes

**Purpose:** every product in KELSON should show its real photo, found by its GS1 barcode, never guessed.
**Owner:** KELSON Super Admin. **Applies to:** demo catalogs, the shared photo library, and photos stores add.
**Source of photos:** Open Food Facts (food, drinks, household and beauty items). Its photos are licensed **CC BY-SA**,
so every photo keeps the credit "Open Food Facts (CC BY-SA)" (shown when the photo is pointed at or long-pressed).

---

## A. For store owners (no internet search needed)

1. **Scan the barcode** with KELSON Scan when you add or stock in a product.
2. If the open database knows that barcode, its photo appears. **Check it is the same product and size.**
3. If it is wrong or missing, tap the product → **📷 Photo** → take your own photo of the front of the pack.
4. Never use a photo of a different size or flavour: customers and the shelf check rely on it.

## B. For the Super Admin: filling a catalog (the step-by-step)

| Step | What to do | Rule |
|---|---|---|
| 1 | Export the product list (name, size). | One product = one size and flavour. |
| 2 | Run `scripts/gs1-photos/find_barcodes.py` (resumable; set `PRODUCTS_GLOB`). | Uses the Open Food Facts search; checks each barcode's GS1 check digit. |
| 3 | Sort the results into **Accept / Check / Reject**. | **Accept:** the name matches fully (score ≥ 1.0), or ≥ 0.85 with a Philippine barcode (prefix 480 or 748). **Check:** anything lower. **Reject:** no match. |
| 4 | **Look at every accepted photo** (contact sheet). | Reject: back labels, hands, blurry, several packs, a different size or flavour. Keep the barcode; leave the photo empty. |
| 5 | Upload the good photos to the app's own storage. | Photos are served from KELSON, not hot-linked. |
| 6 | Add them to the catalog with barcode, photo and credit. | The demo catalog uses `DEMO_PH_FIX`; stores get them through the photo library. |
| 7 | Open the Sell screen and check the tiles. | Count photos and credits; no page errors. |
| 8 | For products still without a photo: a store or the team photographs the real pack. | Same rule: front of the pack, good light, one product. |

**Never:** invent a barcode, use a photo of a similar product, remove the credit, or copy photos from shopping
sites or brand websites (they are not openly licensed).

## C. Pakistan
Fewer Pakistani products are in the open database. Same steps; where nothing is found, take the photo in the store.
Pakistani GS1 barcodes start with **896**.

## D. Results of the first run (28 Nov 2026, Philippine demo store, 50 products)

- **19 barcodes confirmed** (all with a valid GS1 check digit), **16 photos** in use, credited.
- 3 barcodes kept without a photo, because the only photo was unusable: Century Tuna Flakes (back label), San Marino Corned Tuna (hand-held), CDO Beef Loaf (blurry).
- Rejected as different products: C2 Apple Green Tea (database has 355 ml, we sell 230 ml), Mega Corned Sardines (not Sardines in Tomato Sauce), Nestea Lemon and Coffee-mate (foreign packs).
- 12 "check" and 19 "not found": to be photographed in store, or re-checked as the open database grows.
- File: `scripts/gs1-photos/demo_ph_matches.json`.
