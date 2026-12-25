# For GS1 SKUs with no pack photo: look the barcode up on Open Food / Beauty / Products Facts and keep the front photo URL.
# Threaded, about 95 requests a minute per site, resumable. Run: python3 -I scripts/open-products/find_photos.py demo/gs1/ph-skus.json <photos.json>
import json, sys, time, urllib.request, os, threading
from concurrent.futures import ThreadPoolExecutor
skus, out = sys.argv[1], sys.argv[2]
done = json.load(open(out)) if os.path.exists(out) else {}
items = [x for x in json.load(open(skus))["items"] if x[0] and len(x) < 7 and x[0] not in done]
DBS = ["https://world.openfoodfacts.org", "https://world.openbeautyfacts.org", "https://world.openproductsfacts.org"]
locks = {h: threading.Lock() for h in DBS}; last = {h: 0.0 for h in DBS}; save = threading.Lock()
def get(host, code):
    with locks[host]:
        w = last[host] + 0.63 - time.time()
        if w > 0: time.sleep(w)
        last[host] = time.time()
    u = f"{host}/api/v2/product/{code}.json?fields=image_front_url,image_url"
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "product-catalog-sync/1.0"}), timeout=30) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(5 + 10 * i)
        except Exception: time.sleep(3 + 5 * i)
    return None
n = [0]
def one(x):
    code, url = x[0], ""
    for h in DBS:
        d = get(h, code); p = d and d.get("status") == 1 and d.get("product") or {}
        url = p.get("image_front_url") or p.get("image_url") or ""
        if url: break
    with save:
        done[code] = url; n[0] += 1
        if n[0] % 50 == 0: json.dump(done, open(out, "w")); print(n[0], sum(1 for v in done.values() if v), flush=True)
print("todo", len(items), flush=True)
with ThreadPoolExecutor(6) as ex: list(ex.map(one, items))
json.dump(done, open(out, "w")); print("done", len(done), sum(1 for v in done.values() if v), flush=True)
