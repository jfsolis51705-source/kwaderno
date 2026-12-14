#!/bin/sh
# KELSON Super Admin terminal with Gemma 4 on this computer (Mac or Linux).
# First run downloads, once: llama.cpp (MIT, release b12826) and Gemma 4 E2B (Apache-2.0, about 2.8 GB), both checked
# with SHA-256. Then it starts Gemma 4 on this computer only (127.0.0.1:8080) and opens the terminal in your browser.
# Nothing you ask Gemma 4 leaves this computer. Stop it with Ctrl+C.
set -eu
TAG=b12826
REV=2a8538c2e2d4687953a86c422c7c623cfd022880
MODEL=gemma-4-E2B-it-Q4_0.gguf
MODEL_SHA=8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52
MODEL_SIZE=2841481184
HERE=$(cd "$(dirname "$0")" && pwd)
DIR=${KELSON_HOME:-"$HOME/.kelson-terminal"}
mkdir -p "$DIR"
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
  # the pinned release first; llama.cpp removes old releases, so fall back to the newest one (still SHA-256 checked)
  META=$(curl -fsSL "https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/$TAG" || { echo "Release $TAG is gone; using the newest llama.cpp release." >&2; curl -fsSL "https://api.github.com/repos/ggml-org/llama.cpp/releases/latest"; })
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

# 2) Gemma 4 E2B, checked against KELSON's pinned SHA-256 (same file as the KELSON phone app)
if [ ! -f "$DIR/$MODEL" ]; then
  echo "Downloading Gemma 4 (about 2.8 GB, once; it can resume if the connection drops)…"
  curl -fL --retry 5 -C - -o "$DIR/$MODEL.part" "https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/resolve/$REV/$MODEL"
  SZ=$(wc -c < "$DIR/$MODEL.part" | tr -d ' ')
  if [ "$SZ" != "$MODEL_SIZE" ] || [ "$(sha "$DIR/$MODEL.part")" != "$MODEL_SHA" ]; then rm -f "$DIR/$MODEL.part"; echo "Gemma 4 file check failed. Please run again."; exit 1; fi
  mv "$DIR/$MODEL.part" "$DIR/$MODEL"
fi

# 2b) Gemma 4's vision file (mmproj), so it can read phone photos; checked against the SHA-256 Hugging Face publishes at REV
MM="$DIR/gemma-4-E2B-mmproj.gguf"
if [ ! -f "$MM" ]; then
  echo "Downloading Gemma 4's photo reader (once)…"
  TREE=$(curl -fsSL "https://huggingface.co/api/models/ggml-org/gemma-4-E2B-it-GGUF/tree/$REV" || true)
  ROWS=$(printf '%s' "$TREE" | sed 's/{"type"/\
{"type"/g' | grep '"path":"mmproj[^"]*\.gguf"' || true)
  ROW=$(printf '%s\n' "$ROWS" | grep -i 'f16' | head -1 || true); [ -n "$ROW" ] || ROW=$(printf '%s\n' "$ROWS" | head -1)
  MMF=""; MMS=""
  if [ -n "$ROW" ]; then
    MMF=$(printf '%s' "$ROW" | sed -n 's/.*"path":"\(mmproj[^"]*\.gguf\)".*/\1/p')
    MMS=$(printf '%s' "$ROW" | sed -n 's/.*"lfs":{[^}]*"oid":"\([0-9a-f]\{64\}\)".*/\1/p')
  fi
  if [ -n "$MMF" ] && [ -n "$MMS" ]; then
    curl -fL --retry 5 -C - -o "$MM.part" "https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/resolve/$REV/$MMF" || true
    if [ -f "$MM.part" ] && [ "$(sha "$MM.part")" = "$MMS" ]; then mv "$MM.part" "$MM"; else rm -f "$MM.part"; echo "Photo reader file check failed; phone photos won't be read here this time."; fi
  else echo "Couldn't find Gemma 4's photo reader file; phone photos won't be read here this time."; fi
fi
VISION=""; [ -f "$MM" ] && VISION="--mmproj $MM"

# 3) start Gemma 4 on this computer only, serving the terminal page from this folder
URL0=http://127.0.0.1:8080/
( sleep 6; if command -v open >/dev/null 2>&1; then open "$URL0"; elif command -v xdg-open >/dev/null 2>&1; then xdg-open "$URL0"; fi ) >/dev/null 2>&1 &
echo "Gemma 4 is starting. The terminal opens at $URL0  (Ctrl+C stops it)"
LIBDIR=$(dirname "$SERVER")
export LD_LIBRARY_PATH="$LIBDIR${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" DYLD_LIBRARY_PATH="$LIBDIR"
# shellcheck disable=SC2086
exec "$SERVER" -m "$DIR/$MODEL" $VISION --host 127.0.0.1 --port 8080 --path "$HERE" -c 8192 --jinja
