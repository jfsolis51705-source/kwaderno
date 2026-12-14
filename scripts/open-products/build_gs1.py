"""Build the compact offline barcode lists the app downloads (demo/gs1/ph.json, id.json) from data/open-products.
Keeps entries already in the lists (hand-added known products) and adds or updates the rest."""
import json, re, os
t = lambda v: ", ".join(v) if isinstance(v, list) else (v or "")
def brand(b):
    b = re.sub(r"^[a-z]{2}:", "", b.split(",")[0].strip())
    return b.replace("-", " ").title() if b.islower() else b
for cc, f in [("ph", "data/open-products/ph-products.jsonl"), ("id", "data/open-products/id-products.jsonl")]:
    out_path = f"demo/gs1/{cc}.json"
    old = json.load(open(out_path))["p"] if os.path.exists(out_path) else {}
    new = dict(old)
    for line in open(f):
        x = json.loads(line); c = (x.get("code") or "").strip(); n = t(x.get("product_name")).strip()
        if not c.isdigit() or not n: continue
        new[c] = "|".join([n[:70], brand(t(x.get("brands")))[:30], t(x.get("quantity")).strip()[:20]]).rstrip("|")
    json.dump({"v": __import__("datetime").date.today().isoformat(), "source": "Open Food Facts (ODbL)", "n": len(new), "p": new}, open(out_path, "w"), ensure_ascii=False, separators=(",", ":"))
    print(cc, len(old), "→", len(new))
