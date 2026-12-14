# Find each demo product's GS1 barcode and front photo in Open Food Facts (CC BY-SA) via its search service. Resumable.
import json, glob, re, time, os, urllib.request, urllib.parse
def toks(s): return set(w for w in re.sub(r"[^a-z0-9 ]", " ", (s or "").lower().replace("é", "e")).split() if len(w) > 1)
def gs1ok(c):
    c = c.lstrip("0") if len(c) > 13 else c
    if not c.isdigit() or len(c) not in (8, 12, 13): return False
    d = [int(x) for x in c]; s = sum(v * (3 if (len(d) - 1 - i) % 2 else 1) for i, v in enumerate(d[:-1]))
    return (10 - s % 10) % 10 == d[-1]
def search(q):
    u = "https://search.openfoodfacts.org/search?" + urllib.parse.urlencode({"q": q, "page_size": 15, "fields": "code,product_name,brands,quantity,image_front_url,countries_tags"})
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "KELSON-demo/1.0"}), timeout=40) as r: return json.load(r).get("hits", [])
        except Exception as e: time.sleep(2 + 3 * i)
    return []
out = json.load(open("ph_matches2.json")) if os.path.exists("ph_matches2.json") else {}
for f in sorted(glob.glob(os.environ.get('PRODUCTS_GLOB', 'products/*.json'))):
    d = json.load(open(f)); d = d.get('data', d); pid = f.split('/')[-1][:-5]; name = d['name']
    if pid in out: continue
    want = toks(name); best = None
    q = re.sub(r"\b\d+(\.\d+)?\s?(g|ml|l|s|pcs?)\b", "", name, flags=re.I).strip()
    for p in search(q):
        code = (p.get("code") or "").strip(); img = p.get("image_front_url")
        if not img or not gs1ok(code): continue
        brands = p.get("brands") or []; brands = " ".join(b.split(":")[-1].replace("-", " ") for b in (brands if isinstance(brands, list) else [brands]))
        have = toks(f"{brands} {p.get('product_name', '')} {p.get('quantity', '')}")
        sc = len(want & have) / len(want) + (0.15 if "en:philippines" in (p.get("countries_tags") or []) else 0) + (0.05 if code.lstrip('0').startswith(('48', '748')) else 0)
        first = next(iter(sorted(want, key=lambda w: name.lower().find(w))), "")
        brand_ok = name.lower().split()[0].replace("é", "e") in (brands.lower() + " " + (p.get("product_name") or "").lower())
        if brand_ok and (not best or sc > best[0]): best = (round(sc, 2), code, p.get("product_name"), brands, img)
    out[pid] = {"name": name, "match": best}
    json.dump(out, open("ph_matches2.json", "w"), indent=1)
    print(pid, name, "=>", best[:4] if best else None, flush=True)
    time.sleep(0.5)
