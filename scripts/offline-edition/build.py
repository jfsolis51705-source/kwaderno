"""Build the KELSON offline edition into a folder (default: the gh-pages checkout's app/).
Usage: python3 scripts/offline-edition/build.py <out_dir> <ai_dir> <seed_dir> [demo]
  pos / pos-demo: the POS terminal web apps (gh-pages pos/ and pos-demo/): the same app, opening straight into the locked POS;
            pos-demo also runs as the Demo edition (shares the demo/ web app's storage)
  demo:     the KELSON Demo web app (gh-pages demo/, owner 2026-12-23: "i want real and 1 for demo"): same screens as the Demo APK,
            with its own browser storage (keys and databases prefixed), so it never mixes with the real web app on the same site
  ai_dir:   folder with kelson-meaning.json and kelson-owner.json (the app's published ai/ files)
  seed_dir: a dump of the app database with network/rules.json and network/kb/items/*.json
Only approved answers and discount rules are bundled: never store or area numbers (the site is public)."""
import json, os, shutil, sys, hashlib, glob
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
out, ai_dir, seed_dir = sys.argv[1], sys.argv[2], sys.argv[3]
MODE = sys.argv[4] if len(sys.argv) > 4 else ""
DEMO = MODE in ("demo", "pos-demo")
POS = MODE in ("pos", "pos-demo")  # POS terminal (owner, 2026-12-23): opens straight into the locked POS every time
os.makedirs(out, exist_ok=True)
here = os.path.dirname(os.path.abspath(__file__))
app = open(os.path.join(ROOT, "demo/kwaderno-mvp.html"), encoding="utf-8").read()
head = ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#0e7c86"><link rel="apple-touch-icon" href="../icons/apple-touch-icon.png">'
        '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}</style>'
        + ('<script src="edition.js"></script>' if DEMO else '') + ('<script>window.__kwPosTerm=true</script>' if POS else '') + '<script src="ai-bridge.js"></script><script src="shim.js"></script></head><body>')
if DEMO: shutil.copy(os.path.join(here, "edition-demo.js"), os.path.join(out, "edition.js"))
open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(head + app + "</body></html>")
shutil.copy(os.path.join(here, "shim.js"), os.path.join(out, "shim.js"))
shutil.copy(os.path.join(here, "ai-bridge.js"), os.path.join(out, "ai-bridge.js"))  # KELSON AI on the phone (Android app); also used by a founder build's Mobius
def cp(src, dst):
    os.makedirs(os.path.dirname(os.path.join(out, dst)), exist_ok=True); shutil.copy(src, os.path.join(out, dst))
cp(os.path.join(ROOT, "vendor/tensorflow-tfjs-4.22.0/tf.min.js"), "tf/tf.min.js")
for f in ["tesseract.min.js", "worker.min.js", "core/tesseract-core-lstm.wasm.js", "core/tesseract-core-simd-lstm.wasm.js"]:
    cp(os.path.join(ROOT, "vendor/tesseract-5.1.1", f), "ocr/" + f)
cp(os.path.join(ROOT, "vendor/tesseract-5.1.1/lang/eng.traineddata.gz"), "cdn/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/eng.traineddata.gz")
cp(os.path.join(ROOT, "vendor/zxing-0.21.3/zxing-library-0.21.3.min.js"), "cdn/@zxing/library@0.21.3/umd/index.min.js")  # the barcode reader, kept beside the app
cp(os.path.join(ROOT, "vendor/zxing-0.21.3/zxing-library.LICENSE"), "cdn/@zxing/library@0.21.3/LICENSE")
for cc in ["ph", "id"]: cp(os.path.join(ROOT, f"demo/gs1/{cc}.json"), f"gs1/{cc}.json")
cp(os.path.join(ROOT, "demo/gs1/ph-skus.json"), "gs1/ph-skus.json")  # the Philippine SKU universe base list (with typical shelf life), kept offline on phones
for f in ["kelson-meaning.json", "kelson-owner.json"]: cp(os.path.join(ai_dir, f), "ai/" + f)
seed = {}
rules = os.path.join(seed_dir, "network/rules.json")
if os.path.exists(rules): d = json.load(open(rules)); seed["network/rules"] = d.get("data", d)
for p in sorted(glob.glob(os.path.join(seed_dir, "network/kb/items/*.json"))):
    d = json.load(open(p)); seed["network/kb/items/" + os.path.basename(p)[:-5]] = d.get("data", d)
if seed or not os.path.exists(os.path.join(out, "seed.json")):  # no seed given: keep the one already published
    json.dump(seed, open(os.path.join(out, "seed.json"), "w"), ensure_ascii=False)
NAME = ("KELSON Demo POS" if DEMO else "KELSON POS") if POS else "KELSON Demo" if DEMO else "KELSON"
json.dump({"name": NAME, "short_name": NAME, "description": "Store app for sari-sari stores and warungs. Works offline; your records stay on this phone.",
           "id": "./", "start_url": "./", "scope": "./", "display": "standalone", "orientation": "any", "background_color": "#0e7c86", "theme_color": "#0e7c86",
           "icons": [{"src": "../icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"}, {"src": "../icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
                     {"src": "../icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]},
          open(os.path.join(out, "manifest.webmanifest"), "w"), indent=1)
files = ["./", "index.html", "shim.js", "ai-bridge.js", "manifest.webmanifest", "seed.json"] + (["edition.js"] if DEMO else []) + sorted(os.path.relpath(p, out) for p in glob.glob(os.path.join(out, "*", "**", "*"), recursive=True) if os.path.isfile(p)) \
        + ["../icons/icon-192.png", "../icons/icon-512.png", "../icons/maskable-512.png", "../icons/apple-touch-icon.png"]
h = hashlib.sha256()
for f in ["index.html", "shim.js", "ai-bridge.js", "seed.json"] + [x for x in files if not x.startswith("../") and x not in ("./", "index.html", "shim.js", "ai-bridge.js", "seed.json")]:
    h.update(open(os.path.join(out, f), "rb").read())
version = h.hexdigest()[:10]  # changes whenever any file changes, so phones pick up the new version
sw = open(os.path.join(here, "sw.js")).read().replace("__VERSION__", version).replace("__FILES__", json.dumps(files))
if DEMO or POS: sw = sw.replace("kelson-app-", "kelson-" + (MODE or "demo") + "-")  # its own offline copy: the two editions never delete each other's
open(os.path.join(out, "sw.js"), "w").write(sw)
# update.json: what the Android app downloads to update itself (each file's SHA-256 is checked before it is used)
import time
upd = {"version": version, "built": int(time.time()), "files": {}}
for f in files:
    if f.startswith("../") or f == "./": continue
    upd["files"][f] = hashlib.sha256(open(os.path.join(out, f), "rb").read()).hexdigest()
upd["files"]["sw.js"] = hashlib.sha256(open(os.path.join(out, "sw.js"), "rb").read()).hexdigest()
json.dump(upd, open(os.path.join(out, "update.json"), "w"), indent=0)
print("built", out, "version", version, "files", len(files), "seed docs", len(seed) or "kept")
