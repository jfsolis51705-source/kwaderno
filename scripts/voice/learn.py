"""Learn from a teaching file saved by the simulator's Teach test (kelson-teach.json).
- the stress the owner marked by ear → data/talk/learned.json (tl_g2p and drills.py read it, so every new recording says those words their way)
- the owner's own readings → data/talk/teacher/<lang>-<line>.<ext> (a growing bank of real Tagalog / Indonesian speech for later training)
Usage: python3 -I scripts/voice/learn.py kelson-teach.json   (run again with each new file: the more readings, the more it learns)"""
import base64, json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
OUT = os.path.join(ROOT, "data", "talk", "learned.json"); BANK = os.path.join(ROOT, "data", "talk", "teacher")

def main(path):
    t = json.load(open(path, encoding="utf-8"))
    if t.get("kind") != "kelson-teach": sys.exit("not a KELSON teaching file")
    try: learned = json.load(open(OUT, encoding="utf-8"))
    except (OSError, ValueError): learned = {}
    new_w = 0
    for lg in ("tl", "id"):
        for w, v in (t.get("stress", {}).get(lg) or {}).items():
            if not re.fullmatch(r"[a-zà-ÿñ-]{1,40}", w) or not isinstance(v.get("k"), int) or not 0 <= v["k"] < 12: continue
            old = learned.setdefault(lg, {}).get(w)
            if not old or old.get("at", 0) <= v.get("at", 0):
                learned[lg][w] = {"k": v["k"], "at": v.get("at", 0), "n": (old or {}).get("n", 0) + 1}; new_w += 1
    os.makedirs(os.path.dirname(OUT), exist_ok=True); json.dump(learned, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    os.makedirs(BANK, exist_ok=True); saved = 0
    for key, uri in (t.get("audio") or {}).items():
        m = re.fullmatch(r"data:audio/(webm|ogg|mp4|mpeg|wav)[^,]*;base64,([A-Za-z0-9+/=]+)", uri or "")
        if not re.fullmatch(r"(tl|id)-\d{1,3}|r-[a-z0-9]{1,12}-(\d{1,3}|unsure-(tl|id))", key) or not m: continue
        open(os.path.join(BANK, f"{key}.{ {'mpeg': 'mp3'}.get(m.group(1), m.group(1)) }"), "wb").write(base64.b64decode(m.group(2))); saved += 1
    total = len(os.listdir(BANK))
    print(f"learned {new_w} stress marks (tl {len(learned.get('tl', {}))}, id {len(learned.get('id', {}))} words in all); saved {saved} readings ({total} in the bank)")

if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "kelson-teach.json")
