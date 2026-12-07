"""Copy the scanner engines out of the app file (the one source of truth) into the scanner site.
Usage: python3 scripts/scanner/sync.py <gh-pages checkout>   (writes logbook.js and pen.js there)
Also refreshes kelson_brain/web/kelson-pen.js. Then bump CACHE in <gh-pages>/sw.js so phones fetch the new files."""
import os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
app = open(os.path.join(ROOT, "demo/kwaderno-mvp.html"), encoding="utf-8").read()

def script(tag):
    t = f'\n<script id="{tag}">'  # at the start of a line: comments in the app mention the tag too
    a = app.index(t) + len(t)
    return app[a:app.index("</script>", a)]

logbook = script("kwLogbook").split("\n", 1)[1]  # the app's copy has one extra first line ("…headless here")
pen = script("kwPen").lstrip("\n")
pen = pen if pen.endswith("\n") else pen + "\n"
out = [os.path.join(ROOT, "kelson_brain/web/kelson-pen.js")]
if len(sys.argv) > 1:
    site = sys.argv[1]
    if not os.path.exists(os.path.join(site, "sw.js")): sys.exit(f"{site} is not the scanner site (no sw.js)")
    open(os.path.join(site, "logbook.js"), "w", encoding="utf-8").write(logbook)
    out += [os.path.join(site, "pen.js")]
    print("wrote", os.path.join(site, "logbook.js"))
for p in out:
    open(p, "w", encoding="utf-8").write(pen); print("wrote", p)
