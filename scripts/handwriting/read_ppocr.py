#!/usr/bin/env python3
"""KELSON handwriting study: read every sample with PP-OCR (RapidOCR, Apache-2.0, the models shipped in its package), for comparison.
Usage: python3 read_ppocr.py <samples dir> <out.json>"""
import json, sys, time
from pathlib import Path
from rapidocr import RapidOCR

set_dir, out_file = Path(sys.argv[1]), sys.argv[2]
eng = RapidOCR()
out = []
for s in json.loads((set_dir / "truth.json").read_text()):
    t0 = time.time(); r = eng(str(set_dir / s["file"])); ms = int((time.time() - t0) * 1000)
    boxes = list(zip(r.boxes, r.txts)) if r.txts else []
    # put the pieces back into lines: sort by height on the page, join pieces whose middles are on the same line
    items = sorted(((float(sum(p[1] for p in b) / 4), float(min(p[0] for p in b)), float(max(p[1] for p in b) - min(p[1] for p in b)), t) for b, t in boxes))
    lines = []
    for y, x, h, t in items:
        if lines and abs(lines[-1][0] - y) < max(12, h * 0.5): lines[-1][1].append((x, t))
        else: lines.append([y, [(x, t)]])
    text = "\n".join(" ".join(t for _, t in sorted(parts)) for _, parts in lines)
    out.append({"file": s["file"], "text": text, "ms": ms}); print(".", end="", flush=True)
Path(out_file).write_text(json.dumps(out, ensure_ascii=False, indent=1)); print("\nread", len(out))
