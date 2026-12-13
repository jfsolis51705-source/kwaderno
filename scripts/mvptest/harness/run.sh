#!/bin/bash
# The engines' daily test run for the MVP checklist (data/mvptest/checklist.json).
# Builds the stubbed test pages from demo/kwaderno-mvp.html, serves them on :8765, runs every engine suite,
# and prints one line per suite: "<suite> pass|fail|error|timeout". Nothing is written into the repo.
# Usage: [READERS=<gh-pages app/>] scripts/mvptest/harness/run.sh [summary-file]   (needs node + Playwright with Chromium, python3)
set -u
H=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$H/../../.." && pwd); OUT=${1:-$PWD/mvptest-summary.txt}
W=$(mktemp -d); cp -r "$H"/. "$W"/; cp "$W"/suites/*.js "$W"/; cd "$W"
# READERS=<built offline app folder> (gh-pages app/): its own copy of the photo reader (ocr/) and libraries (cdn/), so the
# scanner suites read offline here too; without it they try the public library site.
[ -n "${READERS:-}" ] && { cp -r "$READERS/ocr" "$W/ocr"; mkdir -p "$W/cdn"; cp -r "$READERS/cdn" "$W/cdn/npm"; }
APP="$ROOT/demo/kwaderno-mvp.html" sh build-tests.sh || { echo "could not build the test pages" >&2; exit 1; }
python3 -m http.server 8765 --bind 127.0.0.1 >/dev/null 2>&1 & SRV=$!; trap 'kill $SRV 2>/dev/null' EXIT; sleep 1
: > "$OUT"
run() { s=$1; timeout 240 node "$s" "$W" > "logs-$s.txt" 2>&1; rc=$?
  if grep -q 'ALL PASS' "logs-$s.txt" && ! grep -q '^FAIL' "logs-$s.txt"; then st=pass
  elif [ $rc = 124 ]; then st=timeout
  elif grep -q '^FAIL\|SOME FAILED' "logs-$s.txt"; then st=fail
  elif [ $rc = 0 ]; then st=pass; else st=error; fi
  echo "$s $st" >> "$OUT"; }
export -f run; export W OUT ROOT
ls suites | xargs -P 6 -I{} bash -c 'run {}'
mkdir -p "$ROOT/.mvptest-logs" && cp logs-*.txt "$ROOT/.mvptest-logs/" 2>/dev/null
sort -o "$OUT" "$OUT"; cat "$OUT"
