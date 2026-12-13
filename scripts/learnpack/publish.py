"""Check KELSON's learning pack and copy it to the site: python3 scripts/learnpack/publish.py <gh-pages checkout>
The app fetches <site>/learn/pack.json at most once a day and treats it as data only (it drops anything else).
Public facts only: billers, receipt shorthand, reading tips. Never store, owner or customer data. Raise "v" on every change."""
import json, re, sys, pathlib
SRC = pathlib.Path(__file__).resolve().parents[2] / "data/learnpack/pack.json"
def main(out):
    p = json.loads(SRC.read_text(encoding="utf-8")); bad = []
    if not isinstance(p.get("v"), int) or p["v"] < 1: bad.append("v must be a whole number from 1")
    if len(p.get("billers", [])) > 300: bad.append("at most 300 billers")
    for b in p.get("billers", []):
        if not b.get("name") or len(b["name"]) > 40 or b.get("cat") not in ("power", "water", "load", "rent", "other"): bad.append(f"biller {b}")
        if not 1 <= len(b.get("words", [])) <= 6 or any(len(w) < 3 or len(w) > 40 for w in b["words"]): bad.append(f"biller words {b.get('name')}")
    if len(p.get("words", [])) > 600: bad.append("at most 600 words")
    for t in p.get("tips", {}).get("bill", []) + p.get("tips", {}).get("receipt", []):
        if len(t) > 160 or re.search(r"https?:|<|>|\{|\}", t): bad.append(f"tip too long or has a link/markup: {t[:40]}")
    if re.search(r"\b09\d{9}\b|@[a-z0-9-]+\.[a-z]", json.dumps(p)): bad.append("looks like a phone number or email: public facts only")
    if bad: sys.exit("learning pack refused:\n- " + "\n- ".join(bad))
    body = json.dumps({k: v for k, v in p.items() if k != "about"}, ensure_ascii=False, separators=(",", ":"))
    dst = pathlib.Path(out) / "learn" / "pack.json"; dst.parent.mkdir(parents=True, exist_ok=True); dst.write_text(body, encoding="utf-8")
    print(f"learning pack v{p['v']}: {len(p.get('billers', []))} billers, {len(p.get('words', []))} words -> {dst} ({len(body)} bytes)")
if __name__ == "__main__": main(sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__))
