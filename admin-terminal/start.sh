#!/bin/sh
# KELSON Super Admin terminal with Gemma 4 on this computer (Mac or Linux).
# First run downloads, once: llama.cpp (MIT, release b12826) and the strongest Gemma 4 (Apache-2.0) this computer's memory
# can run: 31B (18 GB, 48 GB+ memory), 26B-A4B (14.6 GB, 24 GB+), E4B (4.6 GB, 10 GB+) or E2B (2.8 GB). KELSON_MODEL=31b|26b|e4b|e2b
# chooses it and is remembered (KELSON_MODEL=auto goes back to picking by memory). 31B thinks best but is slow without a strong computer.
# Each file is checked with SHA-256 at a pinned revision. Then it starts Gemma 4 on this computer only (127.0.0.1:8080) and opens the terminal in your browser.
# Nothing you ask Gemma 4 leaves this computer. Stop it with Ctrl+C.
set -eu
TAG=b12826
if [ -r /proc/meminfo ]; then MEMGB=$(awk '/MemTotal/ { print int($2 / 1048576) }' /proc/meminfo); else MEMGB=$(( $(sysctl -n hw.memsize 2>/dev/null || echo 0) / 1073741824 )); fi
DIR=${KELSON_HOME:-"$HOME/.kelson-terminal"}
mkdir -p "$DIR"
PICKM=${KELSON_MODEL:-}
case "$PICKM" in 31b|26b|e4b|e2b) echo "$PICKM" > "$DIR/model.txt" ;; auto) rm -f "$DIR/model.txt"; PICKM="" ;; *) PICKM="" ;; esac
[ -z "$PICKM" ] && [ -f "$DIR/model.txt" ] && PICKM=$(tr -cd 'a-z0-9' < "$DIR/model.txt")
case "$PICKM" in 31b|26b|e4b|e2b) ;; *) PICKM="" ;; esac
if [ -z "$PICKM" ]; then if [ "$MEMGB" -ge 48 ]; then PICKM=31b; elif [ "$MEMGB" -ge 24 ]; then PICKM=26b; elif [ "$MEMGB" -ge 10 ]; then PICKM=e4b; else PICKM=e2b; fi; fi
if [ "$PICKM" = 31b ] && [ "$MEMGB" -lt 32 ]; then echo "Note: Gemma 4 31B needs about 32 GB of memory or more; this computer has ${MEMGB} GB, so it may be very slow or not start. KELSON_MODEL=auto goes back."; fi
case "$PICKM" in
  31b) REPO=gemma-4-31B-it-GGUF; REV=f39d380138390ea246513ff0f087352f3cfc3a1b; MODEL=gemma-4-31B-it-Q4_0.gguf
       MODEL_SHA=031dc1c5fa9c5a0abbf3c39c5173fb2af65f5ac2dc2a090268561d3c72dcd834; MODEL_SIZE=17992313088; MNAME="Gemma 4 31B (18 GB)"
       MM=mmproj-gemma-4-31B-it-Q8_0.gguf; MM_SHA=8872f1dd7ba6a750a039c04b45812511f4ecf004e229420cea58c8049a970fb6; MM_SIZE=809541728 ;;
  26b) REPO=gemma-4-26B-A4B-it-GGUF; REV=1ca99aae748b4b01f609fa51eb23682ee5f00b85; MODEL=gemma-4-26B-A4B-it-Q4_0.gguf
       MODEL_SHA=d208665ab1cd3a69f7a9a4bc59430e8448c8093d9b06334f566ac59d6d504a03; MODEL_SIZE=14618145824; MNAME="Gemma 4 26B-A4B (14.6 GB)"
       MM=mmproj-gemma-4-26B-A4B-it-Q8_0.gguf; MM_SHA=cc4e855736da450bf1e162d8cccfe0ad685727d0c9e04ef7dd8d884f3121039b; MM_SIZE=806408320 ;;
  e4b) REPO=gemma-4-E4B-it-GGUF; REV=8903cb408c7df39cde2ed15fac397e6d7be92951; MODEL=gemma-4-E4B-it-Q4_0.gguf
       MODEL_SHA=a555b900214b477d8880e7832e0b8925e139b0159640036b09fe472b6f2097f2; MODEL_SIZE=4590807392; MNAME="Gemma 4 E4B (4.6 GB)"
       MM=mmproj-gemma-4-E4B-it-Q8_0.gguf; MM_SHA=9257f21a0f5358204b4a612cff83fad2e56412f4f607f0049331ce60c0cf9d34; MM_SIZE=559874848 ;;
  *)   REPO=gemma-4-E2B-it-GGUF; REV=2a8538c2e2d4687953a86c422c7c623cfd022880; MODEL=gemma-4-E2B-it-Q4_0.gguf
       MODEL_SHA=8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52; MODEL_SIZE=2841481184; MNAME="Gemma 4 E2B (2.8 GB)"
       MM=mmproj-gemma-4-E2B-it-Q8_0.gguf; MM_SHA=042cc2561806cd3b5cb5efb25cab76911e3100c43cc09d854904f921924b1429; MM_SIZE=557368096 ;;
esac
echo "This computer has about ${MEMGB} GB of memory: using $MNAME."
HERE=$(cd "$(dirname "$0")" && pwd)
sha() { if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }
case "$(uname -s)-$(uname -m)" in
  Darwin-arm64) SUF=bin-macos-arm64.tar.gz ;;
  Darwin-x86_64) SUF=bin-macos-x64.tar.gz ;;
  Linux-x86_64) SUF=bin-ubuntu-x64.tar.gz ;;
  Linux-aarch64|Linux-arm64) SUF=bin-ubuntu-arm64.tar.gz ;;
  *) echo "This computer type isn't supported yet: $(uname -s) $(uname -m)"; exit 1 ;;
esac

# 1) llama.cpp, checked against the SHA-256 that GitHub publishes for the release file
LL="$DIR/llama-$TAG"
if [ ! -f "$LL/.ok" ]; then
  echo "Downloading llama.cpp $TAG…"
  META=$(curl -fsSL "https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/$TAG")
  PICK=$(printf '%s\n' "$META" | awk -v suf="$SUF" '
    /"name":/ { name=$0 } /"digest":/ { dg=$0 }
    /"browser_download_url":/ { if (index(name, suf "\"")) { print dg; print $0; exit } }')
  WANT=$(printf '%s\n' "$PICK" | sed -n 's/.*"sha256:\([0-9a-f]\{64\}\)".*/\1/p' | head -1)
  URL=$(printf '%s\n' "$PICK" | sed -n 's/.*"browser_download_url": *"\([^"]*\)".*/\1/p' | head -1)
  [ -n "$WANT" ] && [ -n "$URL" ] || { echo "Couldn't find the llama.cpp file and its checksum for this computer."; exit 1; }
  curl -fL --retry 3 -o "$DIR/llama.tar.gz" "$URL"
  [ "$(sha "$DIR/llama.tar.gz")" = "$WANT" ] || { rm -f "$DIR/llama.tar.gz"; echo "llama.cpp file check failed. Please try again."; exit 1; }
  rm -rf "$LL" && mkdir -p "$LL" && tar -xzf "$DIR/llama.tar.gz" -C "$LL" && rm -f "$DIR/llama.tar.gz" && touch "$LL/.ok"
fi
SERVER=$(find "$LL" -type f -name llama-server | head -1)
[ -n "$SERVER" ] || { echo "llama-server not found in the download."; exit 1; }
chmod +x "$SERVER"

# 2) Gemma 4, checked against KELSON's pinned SHA-256 and size
if [ ! -f "$DIR/$MODEL" ]; then
  echo "Downloading $MNAME, once; it can resume if the connection drops…"
  curl -fL --retry 5 -C - -o "$DIR/$MODEL.part" "https://huggingface.co/ggml-org/$REPO/resolve/$REV/$MODEL"
  SZ=$(wc -c < "$DIR/$MODEL.part" | tr -d ' ')
  if [ "$SZ" != "$MODEL_SIZE" ] || [ "$(sha "$DIR/$MODEL.part")" != "$MODEL_SHA" ]; then rm -f "$DIR/$MODEL.part"; echo "Gemma 4 file check failed. Please run again."; exit 1; fi
  mv "$DIR/$MODEL.part" "$DIR/$MODEL"
fi

# 2b) Gemma 4's eyes and ears (the vision/audio file that matches the model, pinned and SHA-256 checked): shelf photos, receipts, voice
VISION=""
if [ ! -f "$DIR/$MM" ]; then
  echo "Downloading Gemma 4's photo and voice reader (about $((MM_SIZE / 1048576)) MB, once)..."
  if curl -fL --retry 5 -C - -o "$DIR/$MM.part" "https://huggingface.co/ggml-org/$REPO/resolve/$REV/$MM" \
     && [ "$(wc -c < "$DIR/$MM.part" | tr -d ' ')" = "$MM_SIZE" ] && [ "$(sha "$DIR/$MM.part")" = "$MM_SHA" ]; then mv "$DIR/$MM.part" "$DIR/$MM"
  else rm -f "$DIR/$MM.part"; echo "Couldn't get the photo reader this time; photos and voice won't be read here. Run again later."; fi
fi
[ -f "$DIR/$MM" ] && VISION="--mmproj $DIR/$MM"

# the newest terminal page (like the Windows kit): kept only if it is the real page, else the installed one stays
TP="$DIR/index-latest.html"
if curl -fsSL --max-time 15 -o "$TP" "https://jfsolis51705-source.github.io/kwaderno/admin/index.html?t=$(date +%s)" 2>/dev/null \
   && [ "$(wc -c < "$TP" | tr -d ' ')" -gt 20000 ] && grep -q "KELSON Super Admin terminal" "$TP"; then cp "$TP" "$HERE/index.html"; fi
rm -f "$TP"
# full power on the desktop: more memory for long 🎙 Talk conversations and thinking (8K under 10 GB, 16K with 10 GB+, 32K with 32 GB+)
# E2B and E4B (small, a light memory cache) get 32K at 8 GB+ and 64K at 16 GB+; 31B (dense, a heavy cache) 16K, 32K with 64 GB+
case "$PICKM" in
  e2b|e4b) CTX=16384; [ "$MEMGB" -ge 8 ] && CTX=32768; [ "$MEMGB" -ge 16 ] && CTX=65536 ;;
  31b) CTX=16384; [ "$MEMGB" -ge 64 ] && CTX=32768 ;;
  *) CTX=8192; [ "$MEMGB" -ge 10 ] && CTX=16384; [ "$MEMGB" -ge 32 ] && CTX=32768 ;;
esac

# 3) start Gemma 4 on this computer only, serving the terminal page from this folder
URL0=http://127.0.0.1:8080/
( sleep 6; if command -v open >/dev/null 2>&1; then open "$URL0"; elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL0"; fi ) >/dev/null 2>&1 &
echo "Gemma 4 is starting. The terminal opens at $URL0  (Ctrl+C stops it)"
LIBDIR=$(dirname "$SERVER")
export LD_LIBRARY_PATH="$LIBDIR${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" DYLD_LIBRARY_PATH="$LIBDIR"
# shellcheck disable=SC2086
exec "$SERVER" -m "$DIR/$MODEL" $VISION --host 127.0.0.1 --port 8080 --path "$HERE" -c "$CTX" --jinja
