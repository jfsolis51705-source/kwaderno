#!/usr/bin/env python3
"""KELSON handwriting study: draw store notes in 100 handwriting styles (new code, written from scratch).

100 styles = 20 free handwriting fonts (SIL Open Font License, from github.com/google/fonts, downloaded at run
time with their OFL.txt; nothing vendored) x 5 mess levels:
  0 neat     plain paper, steady letters
  1 casual   ruled paper, small wobble
  2 hurried  slant, blue pen, letters bounce
  3 messy    big wobble, uneven size, phone photo at an angle, shadow, blur
  4 v. messy shaky hand, cramped letters, dim light, strong JPEG

The text is made-up store notes (Taglish and Bahasa Indonesia, fake first names, prices, dates). The answer for each
picture is saved beside it (truth.json). Samples are test data: keep them outside the repo.

Usage: python3 make_samples.py <fonts dir> <out dir> [--n-fonts 20]
"""
import json, math, random, sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ITEMS_PH = ["sardinas", "noodles", "kape", "asukal", "bigas", "mantika", "toyo", "suka", "sabon", "shampoo", "itlog",
            "tinapay", "gatas", "yelo", "kandila", "softdrinks", "posporo", "biskwit", "corned beef", "load"]
ITEMS_ID = ["gula", "beras", "minyak", "telur", "kopi", "sabun", "teh", "roti", "susu", "mie"]
NAMES = ["Aling Nena", "Mang Ben", "Ate Liza", "Kuya Jun", "Tita Rose", "Bu Sri", "Pak Budi", "Mbak Rina"]
DAYS_PH = ["Lunes", "Martes", "Miyerkules", "Huwebes", "Biyernes", "Sabado", "Linggo"]
DAYS_ID = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]


def note(rng):
    """One made-up store note: 4-6 short lines, with the prices and counts a store writes."""
    peso = lambda: rng.choice([15, 20, 25, 35, 45, 60, 75, 90, 120, 150, 250, 380])
    if rng.random() < 0.7:  # Philippines
        lines = [f"Dis {rng.randint(1, 28)} {rng.choice(DAYS_PH)}"]
        for _ in range(rng.randint(2, 3)):
            it, q = rng.choice(ITEMS_PH), rng.randint(1, 12)
            lines.append(rng.choice([f"{it} {q} pcs {peso()}", f"{q} {it} {peso()}", f"{it} x{q} = {peso()}"]))
        lines.append(rng.choice([f"Utang ni {rng.choice(NAMES[:5])} {peso()}", f"Bayad {peso() + 100} sukli {rng.choice([5, 10, 20, 50])}",
                                 f"Kulang {rng.choice(ITEMS_PH)} order {rng.randint(2, 24)}"]))
        if rng.random() < 0.6: lines.append(f"Total {rng.randint(150, 2400)}")
    else:  # Indonesia
        rp = lambda: f"{rng.choice([3, 5, 7, 12, 15, 25, 48])}.{rng.choice(['000', '500'])}"
        lines = [f"{rng.choice(DAYS_ID)} {rng.randint(1, 28)}/12"]
        for _ in range(rng.randint(2, 3)):
            lines.append(rng.choice([f"{rng.choice(ITEMS_ID)} {rng.randint(1, 10)} bks {rp()}", f"beli {rng.choice(ITEMS_ID)} {rng.randint(1, 5)} kg"]))
        lines.append(f"Hutang {rng.choice(NAMES[5:])} {rp()}")
    return lines


LEVELS = [  # wobble (px), slant (deg), size jitter, spacing, rotate per letter (deg), blur, perspective, light, jpeg
    dict(name="neat", wob=0.0, slant=0, size=0.00, sp=1.00, rot=0, blur=0.0, persp=0.00, dim=0.00, jpeg=92, paper="plain"),
    dict(name="casual", wob=1.5, slant=4, size=0.05, sp=1.00, rot=2, blur=0.0, persp=0.00, dim=0.05, jpeg=88, paper="ruled"),
    dict(name="hurried", wob=3.0, slant=10, size=0.10, sp=0.95, rot=4, blur=0.6, persp=0.03, dim=0.10, jpeg=80, paper="ruled"),
    dict(name="messy", wob=5.0, slant=14, size=0.18, sp=0.90, rot=7, blur=1.0, persp=0.06, dim=0.25, jpeg=70, paper="grid"),
    dict(name="very messy", wob=7.5, slant=18, size=0.25, sp=0.84, rot=10, blur=1.5, persp=0.09, dim=0.40, jpeg=50, paper="grid"),
]


def paper(w, h, kind, rng, gap):
    base = np.array(rng.choice([(250, 250, 246), (246, 242, 228), (252, 252, 252)]), np.float32)
    img = np.ones((h, w, 3), np.float32) * base + rng.normalvariate(0, 1) + np.random.default_rng(rng.randint(0, 9**9)).normal(0, 2.5, (h, w, 1))
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(im)
    if kind in ("ruled", "grid"):
        for y in range(gap + 40, h, gap): d.line([(0, y), (w, y)], fill=(150, 180, 215), width=2)
        d.line([(90, 0), (90, h)], fill=(220, 140, 140), width=2)
    if kind == "grid":
        for x in range(0, w, gap // 2): d.line([(x, 0), (x, h)], fill=(200, 215, 230), width=1)
    return im


def write_line(layer, font_path, text, x, y, px, lv, rng, ink):
    """Draw one line letter by letter, each letter with its own bounce, size and tilt (how a hand moves)."""
    drift = 0.0
    for ch in text:
        size = max(12, int(px * (1 + rng.uniform(-lv["size"], lv["size"]))))
        f = ImageFont.truetype(font_path, size)
        if ch == " ":
            x += int(f.getlength(" ") * lv["sp"] * rng.uniform(0.9, 1.4)); continue
        drift = 0.7 * drift + rng.normalvariate(0, lv["wob"] * 0.5)
        box = f.getbbox(ch); gw, gh = max(1, box[2] + 8), max(1, int(px * 1.6))
        g = Image.new("L", (gw + 16, gh + 16), 0)
        ImageDraw.Draw(g).text((8, 8), ch, font=f, fill=int(rng.uniform(200, 255)))
        if lv["rot"]: g = g.rotate(rng.uniform(-lv["rot"], lv["rot"]), resample=Image.BICUBIC, expand=False)
        layer.paste(Image.new("RGB", g.size, ink), (int(x), int(y + drift)), g)
        x += f.getlength(ch) * lv["sp"] * rng.uniform(0.92, 1.06)
    return x


def sample(font_path, lines, lv, rng):
    W, H, px = 1400, 1000, rng.randint(54, 64)
    gap = int(px * 1.55)
    im = paper(W, H, lv["paper"], rng, gap)
    ink = rng.choice([(25, 25, 30), (20, 40, 120), (30, 30, 90)]) if lv["wob"] else (25, 25, 30)
    txt = Image.new("RGB", (W, H), (255, 255, 255))
    y = 40 + gap - px * 1.2
    for ln in lines:
        write_line(txt, font_path, ln, 110 + rng.uniform(-8, 20), y, px, lv, rng, ink); y += gap
    # slant the whole writing like a hand that leans
    sh = math.tan(math.radians(rng.uniform(0.4, 1.0) * lv["slant"] * rng.choice([1, 1, 1, -0.5])))
    txt = txt.transform(txt.size, Image.AFFINE, (1, sh, -sh * H / 2, 0, 1, 0), resample=Image.BICUBIC, fillcolor=(255, 255, 255))
    a = np.asarray(txt, np.float32) / 255.0; base = np.asarray(im, np.float32)
    dark = 1 - a.min(axis=2, keepdims=True)  # where there is ink
    out = base * (1 - dark) + np.array(ink, np.float32) * dark
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    if lv["persp"]:  # a phone photo taken at an angle
        p = lv["persp"]; j = lambda: rng.uniform(0, p) * W
        src = [(j(), j()), (j(), H - j()), (W - j(), H - j()), (W - j(), j())]  # PIL QUAD order: UL, LL, LR, UR
        im = im.transform((W, H), Image.QUAD, sum(src, ()), resample=Image.BICUBIC, fillcolor=(90, 80, 70))
    if lv["dim"]:  # dim light from one side
        gx = np.linspace(1, 1 - lv["dim"] * 1.6, W)[None, :, None] if rng.random() < 0.5 else np.linspace(1 - lv["dim"] * 1.6, 1, W)[None, :, None]
        im = Image.fromarray(np.clip(np.asarray(im, np.float32) * np.clip(gx, 0.25, 1) * (1 - lv["dim"] * 0.3), 0, 255).astype(np.uint8))
    if lv["blur"]: im = im.filter(ImageFilter.GaussianBlur(lv["blur"]))
    return im


def main():
    fonts_dir, out = Path(sys.argv[1]), Path(sys.argv[2])
    n = int(sys.argv[sys.argv.index("--n-fonts") + 1]) if "--n-fonts" in sys.argv else 20
    fonts = sorted(p for p in fonts_dir.glob("*.ttf"))[:n]
    out.mkdir(parents=True, exist_ok=True); truth = []
    for fi, fp in enumerate(fonts):
        for li, lv in enumerate(LEVELS):
            rng = random.Random(f"{fp.stem}-{li}")
            lines = note(rng); name = f"hw_{fi:02d}_{li}.jpg"
            sample(str(fp), lines, lv, rng).save(out / name, quality=lv["jpeg"])
            truth.append({"file": name, "font": fp.stem, "level": li, "mess": lv["name"], "text": "\n".join(lines)})
    (out / "truth.json").write_text(json.dumps(truth, ensure_ascii=False, indent=1))
    print(len(truth), "samples in", out)


if __name__ == "__main__":
    main()
