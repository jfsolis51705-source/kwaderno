"""Made-up handwriting sample sheets for the KELSON Pen tests (typed letters on a ruled page, no real person's writing).
Usage: python3 scripts/scanner/make-sheets.py <out_dir>   (needs Pillow and the DejaVu Sans font)
Writes syn_pairs.jpg (Aa…Zz + 0–10, expect 52 letters) and syn_lower.jpg (a…z + 0–10, expect 26 letters)."""
import glob, os, string, sys
from PIL import Image, ImageDraw, ImageFont

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
font = sorted(glob.glob("/usr/share/fonts/**/DejaVuSans.ttf", recursive=True))[0]

def sheet(rows, name, size=60, gap=40):
    im = Image.new("RGB", (1400, 900), (235, 235, 230)); d = ImageDraw.Draw(im); F = ImageFont.truetype(font, size)
    for y in range(80, 900, 70): d.line([(0, y), (1400, y)], fill=(170, 195, 225), width=2)  # light-blue notebook lines
    for i, r in enumerate(rows):
        x = 60
        for t in r.split(" "):
            d.text((x, 60 + i * 110), t, font=F, fill=(30, 30, 40)); x += d.textlength(t, font=F) + gap
    im.save(os.path.join(out, name), quality=90)

U, L = string.ascii_uppercase, string.ascii_lowercase
pairs = [U[i] + L[i] for i in range(26)]
sheet([" ".join(pairs[0:9]), " ".join(pairs[9:18]), " ".join(pairs[18:26]), "0 1 2 3 4 5 6 7 8 9 10"], "syn_pairs.jpg")
sheet([" ".join(L[0:13]), " ".join(L[13:26]), "0 1 2 3 4 5 6 7 8 9 10"], "syn_lower.jpg")
print("wrote", out)
