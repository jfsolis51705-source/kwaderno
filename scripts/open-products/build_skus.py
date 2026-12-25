"""Build KELSON's Philippine SKU universe base list (demo/gs1/ph-skus.json) from our own Open Food Facts copy
(data/open-products/ph-products.jsonl; data ODbL, credit Open Food Facts).

Kept: every product sold in the Philippines in our copy whose GS1 barcode check digit is right (local 480 and imported), with a
product name; plus common products with NO barcode (loose and tingi goods, NON_GS1 below, made-up generic names, no brands).
Each SKU gets a category (the app's own categories) and a TYPICAL shelf life in days for that kind of product. The typical
shelf life is a guide only (the date printed on the pack is the real one); the Super Admin can set the real one per product.
Every phone keeps this file offline (it ships with the app, like gs1/ph.json).

Run from the repo root: python3 -I scripts/open-products/build_skus.py
"""
import json, re, os, sys, time

SRC, OUT = "data/open-products/ph-products.jsonl", "demo/gs1/ph-skus.json"
# optional: python3 -I scripts/open-products/build_skus.py <photos.json> = {barcode: photo URL} looked up by barcode on Open Food / Beauty /
# Products Facts (scripts/open-products/find_photos.py) for products our copy has no photo for
PHOTOS = json.load(open(sys.argv[1])) if len(sys.argv) > 1 else {}
HOSTS = {"https://images.openfoodfacts.org/images/products/": "", "https://images.openbeautyfacts.org/images/products/": "b:", "https://images.openproductsfacts.org/images/products/": "p:"}

def img_path(url):
    for pre, tag in HOSTS.items():
        rest = url[len(pre):] if url.startswith(pre) else ""
        if rest and re.fullmatch(r"[\w./-]+\.(jpg|png|webp)", rest):
            return tag + rest
    return ""

def gtin_ok(code):
    d = [int(x) for x in code.zfill(14)]
    last = d.pop()
    return (10 - sum(x * (3 if i % 2 == 0 else 1) for i, x in enumerate(reversed(d))) % 10) % 10 == last

def brand_of(b):
    b = (b[0] if isinstance(b, list) and b else b or "")
    b = re.sub(r"^[a-z]{2}:", "", str(b).split(",")[0].strip())
    return b.replace("-", " ").title() if b.islower() else b

# (words in the name or Open Food Facts categories, app category, typical shelf life in days). First match wins: specific first.
RULES = [
    (r"ice cream|frozen-desserts", "Others", 365),
    (r"\bbread|pandesal|tasty|loaf|ensaymada|monay\b", "Snacks", 6),
    (r"\bcake|muffin|brownie|hopia|mamon\b", "Snacks", 21),
    (r"\begg\b|\beggs\b", "Others", 28),
    (r"\bcheese\b|queso|keso", "Condiments & cooking", 180),
    (r"yogh?urt|yakult|fermented-milk|cultured", "Coffee & milk", 30),
    (r"fresh milk|pasteuri[sz]ed", "Coffee & milk", 10),
    (r"hotdog|hot dog|tocino|longganisa|frozen|nuggets|siomai|\bham\b|bacon|embutido", "Others", 120),
    (r"corned|sardine|tuna|meat loaf|luncheon|vienna|canned|caldereta|mechado|afritada|beef loaf|pork and beans|canned-foods", "Canned goods", 1095),
    (r"noodle|pancit|canton|mami|ramen|instant-noodles|sotanghon|bihon", "Noodles", 240),
    (r"pasta|spaghetti\b|macaroni|pastas", "Condiments & cooking", 730),
    (r"coffee|kape|3-in-1|3in1|creamer|coffees|cocoa|choco drink|milo|ovaltine|instant-beverages", "Coffee & milk", 365),
    (r"\bmilk|evaporada|evaporated|condensed|powdered milk|milks", "Coffee & milk", 365),
    (r"\bbeer\b|alcoholic|brandy|gin\b|rum\b|vodka|whisk|wine|tanduay|emperador|ginebra", "Drinks", 540),
    (r"\bwater\b|waters|mineral", "Drinks", 730),
    (r"juice|nectar", "Drinks", 270),
    (r"soda|cola|carbonated|softdrink|soft drink|sprite|royal|7up|mountain dew|sodas", "Drinks", 270),
    (r"\btea\b|iced tea|tea-based|energy drink|sports drink|beverages|drink", "Drinks", 270),
    (r"chip|crisps|cracker|chicharon|chicharr|kropek|fish-crackers|salty-snacks|curls|popcorn|nuts|mani|peanut", "Snacks", 180),
    (r"biscuit|cookie|wafer|biscuits|sandwich", "Snacks", 270),
    (r"candy|candies|chocolate|choco|gum|lollipop|marshmallow|confectioner|polvoron|mallows", "Snacks", 365),
    (r"snack|bar\b|bars", "Snacks", 240),
    (r"shampoo|conditioner|soap|lotion|toothpaste|toothbrush|deodorant|cologne|powder|diaper|napkin|sanitary|feminine|tissue|razor|open-beauty|cosmetic|skin", "Personal care", 1095),
    (r"detergent|bleach|fabric|downy|zonrox|surf|tide|ariel|dishwashing|dish|cleaner|disinfect|insecticide|laundry", "Laundry & cleaning", 1095),
    (r"soy sauce|toyo|vinegar|suka|patis|fish sauce|oyster sauce|ketchup|catsup|banana sauce|sauce|condiment|mayonnaise|dressing|seasoning|bouillon|cube|magic sarap|mama sita|sinigang|gravy|bagoong|condiments|sauces|mayonnaises", "Condiments & cooking", 540),
    (r"\boil\b|cooking oil|margarine|butter|fats|lard", "Condiments & cooking", 365),
    (r"\bsugar|sweetener|sugars|asukal", "Condiments & cooking", 730),
    (r"\bsalt\b|asin", "Condiments & cooking", 1095),
    (r"\brice\b|bigas|flour|harina|oats|cereal|breakfasts|cornflakes", "Condiments & cooking", 365),
    (r"jam|spread|peanut butter|matamis|sweet-spreads|spreads|coco jam|honey", "Condiments & cooking", 365),
    (r"vitamin|supplement|dietary", "Others", 730),
]
TYPICAL = {"Canned goods": 1095, "Noodles": 240, "Coffee & milk": 365, "Snacks": 240, "Drinks": 270, "Personal care": 1095,
           "Laundry & cleaning": 1095, "Condiments & cooking": 540, "Others": 365}

def classify(name, cats):
    text = (name + " " + " ".join(c.split(":", 1)[-1] for c in (cats or []))).lower()
    for pat, cat, days in RULES:
        if re.search(pat, text):
            return cat, days
    return "Others", TYPICAL["Others"]

# products a sari-sari store sells with no GS1 barcode: generic names only (no brands), typical shelf life in days
NON_GS1 = [
    ("Rice (per kilo)", "Condiments & cooking", 365), ("Rice (per salop/ganta)", "Condiments & cooking", 365), ("Brown sugar (per 1/4 kilo)", "Condiments & cooking", 365),
    ("White sugar (per 1/4 kilo)", "Condiments & cooking", 730), ("Salt (per pack, repacked)", "Condiments & cooking", 1095), ("Cooking oil (per bottle, repacked)", "Condiments & cooking", 180),
    ("Vinegar (per bottle, repacked)", "Condiments & cooking", 365), ("Soy sauce (per bottle, repacked)", "Condiments & cooking", 365), ("Garlic (per piece/pack)", "Condiments & cooking", 60),
    ("Onion (per piece/pack)", "Condiments & cooking", 30), ("Eggs (per piece)", "Others", 28), ("Salted eggs (per piece)", "Others", 28), ("Pandesal (per piece)", "Snacks", 3),
    ("Bread loaf (local bakery)", "Snacks", 5), ("Ice (per bag)", "Drinks", 1), ("Ice tubig / ice candy", "Snacks", 30), ("Cigarettes (per stick)", "Others", 365),
    ("Kerosene (per bottle)", "Others", 1095), ("Charcoal (per pack)", "Others", 1095), ("Candles (per piece)", "Others", 1095), ("Plastic bags (per pack)", "Others", 1095),
    ("Banana (per piece)", "Others", 5), ("Tomato (per piece/pack)", "Others", 7), ("Fish (dried, per pack)", "Others", 60), ("Peanuts (repacked)", "Snacks", 90),
    ("Banana chips (repacked)", "Snacks", 90), ("Kakanin (rice cake)", "Snacks", 2), ("Turon / banana cue", "Snacks", 1), ("Lumpia (frozen, home-made)", "Others", 30),
    ("Water refill (per gallon)", "Drinks", 30), ("LPG refill", "Others", 3650), ("Load / e-load", "Others", 0), ("Coffee (per sachet, from a pack)", "Coffee & milk", 365),
    ("Shampoo (per sachet, from a strip)", "Personal care", 730), ("Detergent (per sachet, from a pack)", "Laundry & cleaning", 730),
]

def main():
    seen, items = set(), []
    for line in open(SRC, encoding="utf-8"):
        d = json.loads(line)
        code = re.sub(r"\D", "", str(d.get("code") or ""))
        if len(code) not in (8, 12, 13, 14) or not gtin_ok(code) or code in seen:  # every GS1 country: local (480) and imported
            continue
        name = re.sub(r"\s+", " ", str(d.get("product_name") or "")).strip()
        if len(re.sub(r"[^A-Za-z]", "", name)) < 3 or len(name) > 90:
            continue
        brand = brand_of(d.get("brands")).strip()[:40]
        if not re.search(r"[A-Za-z]{2}", brand):
            brand = ""
        if brand and brand.lower() in name.lower():
            brand = ""  # the name already starts with it
        size = re.sub(r"\s+", " ", str(d.get("quantity") or "")).strip()[:20]
        if not re.search(r"\d", size) or not re.search(r"[A-Za-z]", size):
            size = ""  # "1" or "big" is not a size
        cat, life = classify(name, d.get("categories"))
        seen.add(code)
        img = img_path(str(d.get("image_front_url") or "")) or img_path(str(PHOTOS.get(code) or ""))  # pack photo (CC BY-SA), path only
        items.append([code, brand, name, size, cat, life] + ([img] if img else []))
    for i, (name, cat, life) in enumerate(NON_GS1):
        items.append(["", "", name, "", cat, life or None])
    items.sort(key=lambda x: (x[4], (x[1] + " " + x[2]).lower()))
    out = {"v": int(time.time()), "photos": "item[6] = pack photo path under https://images.openfoodfacts.org/images/products/, or b: / p: + path under images.openbeautyfacts.org / images.openproductsfacts.org (their contributors, CC BY-SA)", "source": "Open Food Facts (ODbL): products sold in the Philippines, GS1 check digit verified (local 480 and imported); plus common products with no barcode",
           "note": "life = typical shelf life in days for that kind of product: a guide only; the date printed on the pack is the real one",
           "n": len(items), "typical": TYPICAL, "items": items}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    by = {}
    for it in items:
        by[it[4]] = by.get(it[4], 0) + 1
    print(OUT, len(items), "SKUs", os.path.getsize(OUT) // 1024, "KB", by)

if __name__ == "__main__":
    main()
