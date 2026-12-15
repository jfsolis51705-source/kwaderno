#!/usr/bin/env python3
"""Build the web files of the KELSON Super Admin app (Android, com.kelson.admin): the Super Admin terminal plus the phone
bridges it needs (the phone's voice engine and KELSON AI = Gemma 4 on the phone). The app updates these files by itself from
the site (update.json, each file SHA-256 checked), like the store app.
Usage: python3 admin-terminal/build-app.py <gh-pages checkout>   → writes <gh-pages>/admin-app/"""
import hashlib, json, os, re, shutil, sys, time

here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(here)
out = os.path.join(sys.argv[1], "admin-app"); shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
shim = open(os.path.join(root, "scripts/offline-edition/shim.js")).read()
a = shim.index("/* KELSON voice on the Android app"); b = shim.index("})();", a) + len("})();")
open(os.path.join(out, "kw-tts.js"), "w").write(shim[a:b] + "\n")
shutil.copyfile(os.path.join(root, "scripts/offline-edition/ai-bridge.js"), os.path.join(out, "ai-bridge.js"))
html = open(os.path.join(here, "index.html")).read()
i = html.index("<script>")
html = html[:i] + '<script src="kw-tts.js"></script>\n<script src="ai-bridge.js"></script>\n' + html[i:]
open(os.path.join(out, "index.html"), "w").write(html)
for f in ["icon-192.png", "icon-512.png", "kelson.png", "manifest.webmanifest"]:
    shutil.copyfile(os.path.join(here, f), os.path.join(out, f))
files = sorted(f for f in os.listdir(out))
h = hashlib.sha256()
upd = {"files": {}}
for f in files:
    d = open(os.path.join(out, f), "rb").read(); upd["files"][f] = hashlib.sha256(d).hexdigest(); h.update(f.encode() + d)
upd = {"version": h.hexdigest()[:12], "built": int(time.time()), **upd}
json.dump(upd, open(os.path.join(out, "update.json"), "w"), indent=0)
print("built", out, "version", upd["version"], "files", len(files))
