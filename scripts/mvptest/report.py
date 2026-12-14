#!/usr/bin/env python3
"""Turn one engine run (lines "suite.js pass|fail|error|timeout") into per-item results for the MVP checklist.
Usage: report.py checklist.json summary.txt [previous-mvptest.json] > engine.json
pass  = every suite for the item passed
fail  = a suite's check failed (a possible bug; the daily run then checks whether the test or the app is wrong)
none  = no suite could run (the test itself needs updating) or the item has no engine test yet
human = needs a real phone; shown with the browser result when there is one"""
import json, sys, datetime
cl = json.load(open(sys.argv[1]))["items"]
st = {}
for line in open(sys.argv[2]):
    p = line.split()
    if len(p) == 2: st[p[0]] = p[1]
prev = json.load(open(sys.argv[3])) if len(sys.argv) > 3 else {}
res, npass, nfail, nnone = {}, 0, 0, 0
for it in cl:
    got = [(s, st.get(s)) for s in it.get("engine", []) if st.get(s)]
    fails = [s for s, v in got if v == "fail"]; passes = [s for s, v in got if v == "pass"]; broken = [s for s, v in got if v in ("error", "timeout")]
    if fails: s, d = "fail", "failed: " + ", ".join(fails)
    elif passes: s, d = "pass", "passed: " + ", ".join(passes) + (f" (needs update: {', '.join(broken)})" if broken else "")
    else: s, d = "none", ("test needs updating: " + ", ".join(broken)) if broken else "no engine test yet"
    if it.get("humanOnly") and s != "fail": d += " · " + it["humanOnly"]
    res[it["id"]] = {"s": s, "detail": d}
    npass += s == "pass"; nfail += s == "fail"; nnone += s == "none"
hu = prev.get("human", {})
missed = [it["title"] for it in cl if hu.get(it["id"], {}).get("s") == "bug" and res[it["id"]]["s"] == "pass"]
now = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
text = f"🧪 Daily run: {npass} pass, {nfail} fail, {nnone} without a working test ({len(st)} suites)."
if nfail: text += "\nFailed: " + ", ".join(it["title"] for it in cl if res[it["id"]]["s"] == "fail") + ". Next: checking whether each one is a real bug or an old test."
if missed: text += "\nYou found bugs the engines missed: " + ", ".join(missed) + " — adding tests for them."
print(json.dumps({"engine": {"runAt": now, "suites": len(st), "results": res}, "logEntry": {"at": now, "who": "Engines", "text": text}}, ensure_ascii=False, indent=1))
