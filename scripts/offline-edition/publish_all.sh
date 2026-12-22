#!/bin/sh
# Rebuild EVERY KELSON web edition from demo/kwaderno-mvp.html into a gh-pages checkout, so none is left behind
# (owner, 2026-12-23: "demo and real app and setup exe make sure all received update every time i change something").
#   sh scripts/offline-edition/publish_all.sh <gh-pages dir> <ai dir> [seed dir]
# Builds app/ (KELSON), demo/ (KELSON Demo), pos/ (KELSON POS), pos-demo/ (KELSON Demo POS) and the Super Admin admin/ + admin-app/,
# then raises the site's offline cache (root sw.js kwscan-vN). The Android apps (store, Demo) read app/update.json, the desktop
# icons (desktop-app/ KELSON-Setup.exe, KELSON-Demo-Setup.exe) open app/, pos/, demo/, pos-demo/: they all get it from this one publish.
# Then commit + push gh-pages, and push main (Cloudflare serves gh-pages after a main push).
set -e
GH=$1; AI=$2; SEED=${3:-}
[ -d "$GH/app" ] && [ -d "$AI" ] || { echo "usage: publish_all.sh <gh-pages dir> <ai dir> [seed dir]"; exit 1; }
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
EMPTY=$(mktemp -d); trap 'rm -rf "$EMPTY"' EXIT; [ -n "$SEED" ] || SEED=$EMPTY
for m in app demo pos pos-demo; do
  mkdir -p "$GH/$m"; [ -f "$GH/$m/seed.json" ] || cp "$GH/app/seed.json" "$GH/$m/seed.json"
  mode=$m; [ "$m" = app ] && mode=""
  python3 "$ROOT/scripts/offline-edition/build.py" "$GH/$m" "$AI" "$SEED" $mode
done
cp "$ROOT/admin-terminal/index.html" "$GH/admin/index.html"; python3 "$ROOT/admin-terminal/build-app.py" "$GH"
N=$(sed -n 's/.*kwscan-v\([0-9]*\).*/\1/p' "$GH/sw.js" | head -1); [ -n "$N" ] && sed -i "s/kwscan-v$N/kwscan-v$((N+1))/" "$GH/sw.js" && echo "site cache kwscan-v$((N+1))"
for m in app demo pos pos-demo; do printf '%s ' "$m:$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['version'])" "$GH/$m/update.json")"; done; echo
