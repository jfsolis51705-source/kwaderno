#!/usr/bin/env python3
"""KELSON handwriting study: score readers against the answers.

CER = character errors / characters, WER = word errors / words (both after lower-casing and joining lines),
Numbers = share of the note's numbers read exactly (prices, counts, dates): the part that matters most in a store.
Also lists what each reader mixes up (letters and whole words), so KELSON can learn its usual mistakes.

Usage: python3 score.py <samples dir> name=reads.json [name=reads.json ...] [--json out.json]
"""
import json, re, sys
from collections import Counter
from difflib import SequenceMatcher
from pathlib import Path


def lev(a, b):
    if len(a) < len(b): a, b = b, a
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i]
        for j, y in enumerate(b, 1): cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x != y)))
        prev = cur
    return prev[-1]


norm = lambda t: re.sub(r"\s+", " ", str(t).lower()).strip()
NUM = re.compile(r"\d+(?:[.,/]\d+)*")


def score_one(truth, read):
    t, r = norm(truth), norm(read)
    tn, rn = Counter(NUM.findall(t)), Counter(NUM.findall(r))
    return dict(cer=lev(t, r) / max(1, len(t)), wer=lev(t.split(), r.split()) / max(1, len(t.split())),
                num=sum((tn & rn).values()) / max(1, sum(tn.values())), nums=sum(tn.values()), numok=sum((tn & rn).values()))


def mixups(pairs):
    """What gets read as what: single letters and whole words (read -> right)."""
    chars, words = Counter(), Counter()
    for truth, read in pairs:
        t, r = norm(truth), norm(read)
        for op, a1, a2, b1, b2 in SequenceMatcher(None, r, t, autojunk=False).get_opcodes():
            if op == "replace" and a2 - a1 == b2 - b1 and a2 - a1 <= 2:
                for x, y in zip(r[a1:a2], t[b1:b2]):
                    if x != " " and y != " ": chars[(x, y)] += 1
        tw, rw = t.split(), r.split()
        for op, a1, a2, b1, b2 in SequenceMatcher(None, rw, tw, autojunk=False).get_opcodes():
            if op == "replace" and a2 - a1 == b2 - b1:
                for x, y in zip(rw[a1:a2], tw[b1:b2]): words[(x, y)] += 1
    return chars, words


def main():
    set_dir = Path(sys.argv[1]); truth = {s["file"]: s for s in json.loads((set_dir / "truth.json").read_text())}
    out_json = sys.argv[sys.argv.index("--json") + 1] if "--json" in sys.argv else None
    report = {}
    for arg in [a for a in sys.argv[2:] if "=" in a]:
        name, f = arg.split("=", 1); reads = json.loads(Path(f).read_text())
        rows = [dict(score_one(truth[r["file"]]["text"], r["text"]), level=truth[r["file"]]["level"], font=truth[r["file"]]["font"], ms=r.get("ms"), file=r["file"]) for r in reads]
        avg = lambda rs, k: round(sum(x[k] for x in rs) / max(1, len(rs)), 3)
        by = {lv: dict(n=len(rs), cer=avg(rs, "cer"), wer=avg(rs, "wer"), num=avg(rs, "num")) for lv in range(5) if (rs := [x for x in rows if x["level"] == lv])}
        ms = [x["ms"] for x in rows if x["ms"]]
        chars, words = mixups([(truth[r["file"]]["text"], r["text"]) for r in reads])
        report[name] = dict(n=len(rows), cer=avg(rows, "cer"), wer=avg(rows, "wer"), num=avg(rows, "num"),
                            ms=round(sum(ms) / len(ms)) if ms else None, levels=by, rows=rows,
                            chars=[[a, b, n] for (a, b), n in chars.most_common(40)], words=[[a, b, n] for (a, b), n in words.most_common(80)])
        print(f"\n{name}: {len(rows)} photos  CER {report[name]['cer']:.1%}  WER {report[name]['wer']:.1%}  numbers right {report[name]['num']:.1%}  avg {report[name]['ms']} ms")
        for lv, v in by.items(): print(f"  level {lv}: CER {v['cer']:.1%}  WER {v['wer']:.1%}  numbers {v['num']:.1%}  (n={v['n']})")
        print("  letter mix-ups:", ", ".join(f"{a}->{b} x{n}" for a, b, n in report[name]["chars"][:15]))
    if out_json: Path(out_json).write_text(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
