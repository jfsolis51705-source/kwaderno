#!/usr/bin/env python3
"""KELSON handwriting study -> learning pack: put the study's results in data/learnpack/pack.json (section "hand", tips.text)
and raise v. Phones get it with the daily pack check (scripts/learnpack/publish.py <gh-pages>).

Usage: python3 build_pack.py <scores.json from score.py --json> <date> name=Shown name [name=Shown name ...]
Only made-up samples are measured; no store data goes in. Reader names must not name an AI vendor (the pack is public)."""
import json, re, sys
from pathlib import Path

PACK = Path(__file__).resolve().parents[2] / "data/learnpack/pack.json"

# store-note words a hand writes (Tagalog, Bahasa Indonesia, English): the basic reader's fixer uses them offline
WORDS = """pcs bks dus pack sachet tingi bote lata kahon kilo kg gram liter
utang hutang bayad sukli total kulang order beli bayar lunas kembalian sisa
biskwit softdrinks noodles shampoo corned beef load kandila sardinas tuyo daing bawang sibuyas kamatis harina pandesal kape gatas
yelo uling gaas mantika toyo suka patis itlog bigas asukal asin posporo sigarilyo sabon tinapay
gula beras minyak telur kopi sabun teh roti susu mie rokok garam kecap air galon gas tepung sambal saos bumbu sikat odol detergen pewangi popok permen es""".split()

TIPS = [
    "Read numbers digit by digit: in handwriting 1 and 7, 5 and S, 0 and O, 6 and b, 9 and g are often mixed up.",
    "A note line is usually item, count, price: what follows pcs, bks, x or = is a number, never a letter.",
    "Indonesian prices use a dot for thousands (15.000 is fifteen thousand rupiah): keep the dot.",
    "Names after Aling, Mang, Ate, Kuya, Bu, Pak or Mbak are people: copy them as written, never turn them into a product.",
    "Hurried writing runs words together (Kulangtoyo is Kulang toyo) and splits them: keep the store words whole.",
    "When a word or number can't be read, write [?]. Never guess a price.",
]


def main():
    scores = json.loads(Path(sys.argv[1]).read_text()); date = sys.argv[2]
    names = dict(a.split("=", 1) for a in sys.argv[3:])
    readers, confuse = [], []
    for key, shown in names.items():
        r = scores[key]  # error rates over 100 % (extra junk words) are kept as 100 %
        assert not re.search(r"claude|anthropic|gemma|google|openai", shown, re.I), "the pack is public: no AI vendor names"
        readers.append({"name": shown, "n": r["n"], "cer": min(1, r["cer"]), "wer": min(1, r["wer"]), "num": r["num"], "ms": r["ms"] or 0,
                        "levels": [r["levels"][str(i)]["num"] for i in range(5)] if len(r["levels"]) == 5 else []})
    base = scores[next(iter(names))]  # the app's basic reader: its letter mix-ups
    confuse = [[a, b, n] for a, b, n in base["chars"] if n >= 3][:24]
    p = json.loads(PACK.read_text())
    if (p.get("hand") or {}).get("study", {}).get("date") != date: p["v"] = int(p["v"]) + 1  # once per study, not on every re-run
    p["date"] = date
    p.setdefault("tips", {})["text"] = TIPS
    p["hand"] = {"words": sorted(set(WORDS)), "confuse": confuse,
                 "study": {"date": date, "samples": base["n"], "readers": readers,
                           "note": "Made-up notes drawn by a program, not real people's writing: real notes are harder. KELSON AI on the phone was not measured here."}}
    PACK.write_text(json.dumps(p, ensure_ascii=False, indent=1) + "\n")
    print(f"pack v{p['v']}: {len(p['hand']['words'])} note words, {len(confuse)} mix-ups, {len(readers)} readers")


if __name__ == "__main__":
    main()
