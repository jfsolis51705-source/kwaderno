# Download Open Food Facts products for one country into our own JSONL copy (ODbL data, CC BY-SA photos). Resumable.
import json, sys, time, os, urllib.request, urllib.parse
country, out = sys.argv[1], sys.argv[2]
F = "code,product_name,brands,quantity,categories,image_front_url,countries,last_modified_t"
def page(n):
    u = "https://search.openfoodfacts.org/search?" + urllib.parse.urlencode({"q": f'countries:"en:{country}"', "page_size": 100, "page": n, "fields": F})
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "product-catalog-sync/1.0"}), timeout=60) as r: return json.load(r)
        except Exception as e: time.sleep(3 + 4 * i)
    return None
seen = set()
if os.path.exists(out):
    for l in open(out): seen.add(json.loads(l)["code"])
first = page(1); total = first["page_count"] if first else 0
print(country, "count", first.get("count"), "pages", total, flush=True)
with open(out, "a") as f:
    for n in range(1, total + 1):
        d = first if n == 1 else page(n)
        if not d: print("page fail", n, flush=True); continue
        for h in d.get("hits", []):
            c = (h.get("code") or "").strip()
            if not c or c in seen: continue
            seen.add(c); f.write(json.dumps({k: h.get(k) for k in F.split(",")}, ensure_ascii=False) + "\n")
        if n % 10 == 0: print(country, n, "/", total, len(seen), flush=True)
        time.sleep(0.4)
print("done", country, len(seen), flush=True)
