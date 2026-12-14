"""Merge what the Super Admin approved into KELSON's learning pack, for the next version of the app.
python3 scripts/learnpack/next_version.py <export.json>   (then publish.py, the app's tests, and the site build)

export.json = {"network": <kw_docs network/learned data>, "tests": [<stores/*.learned.test>], "scan": [<stores/*.learned.scan>], "request": <admin/nextbuild or null>}
Only what the Super Admin shared with all stores is used (billers, receipt shorthand, handwriting word fixes). Anything that
looks like an account number, phone, email, amount or link is refused. If most stores held the current pack back (it read
their own checked work worse), nothing is published: a person looks first. Prints one JSON line: {"status": ..., ...}."""
import json, re, sys, datetime, pathlib
SRC = pathlib.Path(__file__).resolve().parents[2] / "data/learnpack/pack.json"
CATS = {"power", "water", "load", "rent", "other"}
def fold(t): return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", " ", str(t or "").lower())).strip()
def unsafe(t): return bool(re.search(r"\d{6,}|@|https?:|www\.|\b09\d{9}\b|[<>{}]|\d+[.,]\d{2}\b", str(t)))
def main(path):
    ex = json.loads(pathlib.Path(path).read_text(encoding="utf-8")); net = ex.get("network") or {}; tests = [t for t in ex.get("tests") or [] if isinstance(t, dict)]
    p = json.loads(SRC.read_text(encoding="utf-8")); cur = int(p["v"]); refused = []
    scan = {}  # stores' ✅ / ❌ / ✏️ counts per scanner and reader (counts only), reported with every result
    for x in ex.get("scan") or []:
        for k, rd in (x or {}).items():
            if k not in ("receipt", "bill", "text") or not isinstance(rd, dict): continue
            for r, c in rd.items():
                if r not in ("phoneai", "ai", "phone") or not isinstance(c, dict): continue
                t = scan.setdefault(f"{k}/{r}", {"ok": 0, "wrong": 0, "edit": 0})
                for v in t: t[v] += int(c.get(v) or 0)
    mine = [t for t in tests if int(t.get("v") or 0) == cur]
    held = sum(1 for t in mine if t.get("held")); worse = sum(int(t.get("worse") or 0) for t in mine); better = sum(int(t.get("better") or 0) for t in mine)
    if mine and held * 2 > len(mine):
        print(json.dumps({"status": "held", "v": cur, "stores": len(mine), "held": held, "better": better, "worse": worse,
                          "note": f"{held} of {len(mine)} stores held pack #{cur} back (worse on their own checked reads). Nothing published; review it first."})); return 3
    names = {fold(b["name"]) for b in p.get("billers", [])}; add = {"billers": 0, "words": 0, "fixes": 0}
    for b in (net.get("billers") or [])[:300]:
        n, c = str(b.get("name") or "").strip()[:40], b.get("cat")
        if not n or c not in CATS or len(fold(n)) < 3 or unsafe(n): refused.append(f"biller {n[:40]!r}"); continue
        if fold(n) in names: continue
        p["billers"].append({"name": n, "cat": c, "words": [fold(n)]}); names.add(fold(n)); add["billers"] += 1
    have = {(f, t) for f, t in p.get("words", [])}
    for w in (net.get("words") or [])[:600]:
        if not isinstance(w, list) or len(w) != 2: continue
        f, t = fold(w[0])[:30], fold(w[1])[:40]
        if len(f) < 2 or not t or unsafe(w[0]) or unsafe(w[1]): refused.append(f"word {f!r}"); continue
        if (f, t) in have: continue
        p["words"].append([f, t]); have.add((f, t)); add["words"] += 1
    hand = p.setdefault("hand", {}); fx = hand.setdefault("fixes", []); seen = {f for f, _ in fx}
    for w in ((net.get("hand") or {}).get("fixes") or [])[:400]:
        if not isinstance(w, list) or len(w) != 2: continue
        f, t = str(w[0]), str(w[1])
        if not (re.fullmatch(r"[a-z]{3,30}", f) and re.fullmatch(r"[a-z]{3,30}", t)) or f == t: refused.append(f"fix {f[:30]!r}"); continue
        if f in seen: continue
        fx.append([f, t]); seen.add(f); add["fixes"] += 1
    cf = hand.setdefault("confuse", []); idx = {(c[0], c[1]): c for c in cf}; add["letters"] = 0
    for c in ((net.get("hand") or {}).get("confuse") or [])[:40]:  # one letter each, answered by owners and confirmed by the total
        if not isinstance(c, list) or len(c) < 2: continue
        a, b, n = str(c[0]), str(c[1]), max(1, int(c[2]) if len(c) > 2 and str(c[2]).isdigit() else 1)
        if len(a) != 1 or len(b) != 1 or a == b or unsafe(a + b) or not (a + b).strip(): refused.append(f"letter {a!r}"); continue
        if (a, b) in idx: idx[(a, b)][2] = max(int(idx[(a, b)][2]), n); continue
        cf.append([a, b, n]); idx[(a, b)] = cf[-1]; add["letters"] += 1
    cf.sort(key=lambda c: -int(c[2])); del cf[40:]
    if len(p["billers"]) > 300 or len(p["words"]) > 600 or len(fx) > 400:
        print(json.dumps({"status": "refused", "v": cur, "note": "pack would be over its size limits"})); return 2
    if not any(add.values()):
        print(json.dumps({"status": "nothing-new", "v": cur, "scan": scan, "refused": refused[:20], "stores": len(mine), "better": better, "worse": worse})); return 0
    p["v"] = cur + 1; p["date"] = datetime.date.today().isoformat()
    SRC.write_text(json.dumps(p, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps({"status": "merged", "v": p["v"], "scan": scan, "added": add, "refused": refused[:20], "tested_on_phones": {"v": cur, "stores": len(mine), "better": better, "worse": worse, "held": held},
                      "request": (ex.get("request") or {}).get("note", "")[:300]})); return 0
if __name__ == "__main__": sys.exit(main(sys.argv[1]) if len(sys.argv) > 1 else __doc__)
