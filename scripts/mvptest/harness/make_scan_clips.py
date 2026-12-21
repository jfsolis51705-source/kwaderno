#!/usr/bin/env python3
"""Fake-camera clips for scanangles.js: one barcode picture (PNG, white background) placed close, far, tilted and under shadows.
Usage: python3 make_scan_clips.py <barcode.png> <out folder>   (needs Pillow and ffmpeg; clips stay outside the repo)."""
import os, subprocess, sys
from PIL import Image

def main(src_path, out):
    os.makedirs(out, exist_ok=True)
    src = Image.open(src_path).convert("RGB")

    def place(scale, rot):
        bg = Image.new("RGB", (1280, 720), (70, 70, 70))
        im = src.resize((int(src.width * scale), int(src.height * scale))).convert("RGBA").rotate(rot, expand=True, fillcolor=(0, 0, 0, 0))
        x0, y0 = (1280 - im.width) // 2, (720 - im.height) // 2
        bg.paste(im, (x0, y0), im)
        return bg, x0, im.width

    def shade(bg, x0, w, dark, ramp):  # a diagonal shadow over the left 55% of the code; ramp = how soft its edge is (px)
        px = bg.load()
        for y in range(720):
            for x in range(1280):
                e = x0 + w * 0.55 + (y - 360) * 0.3
                t = 1.0 if ramp == 0 and x < e else 0.0 if ramp == 0 else min(1, max(0, (e - x) / ramp + 0.5))
                f = 1 - (1 - dark) * t
                r, g, b = px[x, y]
                px[x, y] = (int(r * f), int(g * f), int(b * f))
        return bg

    clips = {"near": place(1.2, 0)[0], "far": place(0.42, 0)[0], "tilt20": place(0.6, 20)[0], "tilt45": place(1.0, 45)[0]}
    for name, dark, ramp in [("softshadow", 0.3, 140), ("midshadow", 0.25, 50), ("shadow", 0.22, 0)]:
        bg, x0, w = place(0.9, 0)
        clips[name] = shade(bg, x0, w, dark, ramp)
    for name, im in clips.items():
        png = os.path.join(out, name + ".png")
        im.save(png)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-loop", "1", "-i", png, "-t", "2", "-r", "10", "-pix_fmt", "yuv420p",
                        os.path.join(out, name + ".y4m")], check=True)
        print("made", name)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
