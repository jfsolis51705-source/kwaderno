"""The four stages, as plain commands (standard library argparse; a Typer CLI is in plugins/typer_cli.py).

  python -m kelson_brain.stages a   Stage A: 1-year simulation with the trial plugins
  python -m kelson_brain.stages b   Stage B: copy memory.json + the report to snapshots/year1_copy/ (timestamped too)
  python -m kelson_brain.stages c   Stage C: build the native system with the plugin code removed; prove it runs without them
  python -m kelson_brain.stages d   Stage D: native replacement on the copied memory; post-migration continuity test
  python -m kelson_brain.stages all
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time

PKG = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(PKG)
RUNTIME = os.path.join(PKG, "runtime")
SNAP = os.path.join(PKG, "snapshots")
NATIVE = os.path.join(RUNTIME, "native_system")
MEMORY = os.path.join(RUNTIME, "memory.json")


def _sha(path: str) -> str:
    with open(path, "rb") as f:
        return hashlib.sha256(f.read()).hexdigest()


def stage_a(days: int = 365) -> dict:
    sys.path.insert(0, ROOT)
    from kelson_brain.core.engine import Engine
    from kelson_brain.plugins import trial_plugins
    from kelson_brain.plugins.sim_online_ai import SimulatedOnlineAI
    from kelson_brain.sim.simulate import run_year, seeded_memory, write_report
    from kelson_brain.sim.workload import Workload
    wl = Workload()
    eng = Engine(seeded_memory(wl))
    for p in trial_plugins():
        if p.kind not in eng.reg.active:
            eng.reg.use(p)
    eng.online_ai = SimulatedOnlineAI(wl.oracle())
    print("Stage A — plugins:", "; ".join(eng.reg.notes))
    result = run_year(eng, wl, days=days)
    os.makedirs(RUNTIME, exist_ok=True)
    eng.mem.save(MEMORY)
    jp, mp = write_report(result, RUNTIME)
    f = result["final"]
    print(f"Stage A — final online AI {f['online_ai_pct']:.2f}% (cap 5%: {'OK' if result['online_cap_ok'] else 'OVER'}) · "
          f"offline hit {f['offline_hit_pct']:.1f}% · correct {f['correct_pct']:.1f}% · memory.json {os.path.getsize(MEMORY) // 1024} KB")
    return result


def stage_b() -> str:
    if not os.path.exists(MEMORY):
        raise SystemExit("run stage a first")
    stamp = time.strftime("%Y%m%d-%H%M%S")
    dated = os.path.join(SNAP, f"year1_copy_{stamp}")
    latest = os.path.join(SNAP, "year1_copy")
    for dst in (dated, latest):
        if os.path.isdir(dst):
            shutil.rmtree(dst)
        os.makedirs(dst)
        for name in ("memory.json", "year1_report.json", "year1_report.md"):
            shutil.copy2(os.path.join(RUNTIME, name), os.path.join(dst, name))
        with open(os.path.join(dst, "MANIFEST.json"), "w", encoding="utf-8") as f:
            json.dump({"copied": stamp, "sha256": {n: _sha(os.path.join(dst, n)) for n in ("memory.json", "year1_report.json")}}, f, indent=1)
    assert _sha(os.path.join(latest, "memory.json")) == _sha(MEMORY)
    print(f"Stage B — copied memory.json + report to {os.path.relpath(dated, ROOT)} and {os.path.relpath(latest, ROOT)} (sha256 verified)")
    return latest


# what Stage C/D run inside the native system: network blocked, no plugin package may be importable or imported
_NATIVE_CHECK = r'''
import json, socket, sys
def _no_net(*a, **k): raise OSError("network blocked for the offline check")
socket.socket.connect = _no_net; socket.create_connection = _no_net
sys.path.insert(0, {root!r})
import kelson_brain.core.engine as E
from kelson_brain.core.memory import MemoryStore
try:
    import kelson_brain.plugins  # must be gone
    print(json.dumps({{"error": "plugins still importable"}})); sys.exit(1)
except ImportError:
    pass
mem = MemoryStore({mem!r})
eng = E.Engine(mem); eng.online = False
probes = json.load(open({probes!r}, encoding="utf-8"))
out = [eng.handle(p["raw"], day=999) for p in probes]
banned = [m for m in sys.modules if m.split(".")[0] in ("sklearn", "scipy", "pydantic", "typer", "rich", "sentence_transformers", "torch", "smolagents") or m.startswith("kelson_brain.plugins")]
print(json.dumps({{"answers": [[o["tier"], o["intent"], o["verified"]] for o in out], "banned_modules": banned,
                  "similarity": eng.reg.get("similarity").name, "validator": eng.reg.get("validator").name, "summary": mem.summary()}}))
'''


def stage_c() -> str:
    if os.path.isdir(NATIVE):
        shutil.rmtree(NATIVE)
    dst = os.path.join(NATIVE, "kelson_brain")
    shutil.copytree(PKG, dst, ignore=shutil.ignore_patterns("plugins", "runtime", "snapshots", "__pycache__", "tests", "*.pyc"))
    removed = [n for n in sorted(os.listdir(os.path.join(PKG, "plugins"))) if n.endswith(".py")]
    with open(os.path.join(NATIVE, "REMOVED_PLUGINS.json"), "w", encoding="utf-8") as f:
        json.dump({"removed": removed, "at": time.strftime("%Y-%m-%dT%H:%M:%S")}, f, indent=1)
    # quick proof: the native system imports and answers with the network blocked and no plugins on disk
    probes = os.path.join(NATIVE, "probes.json")
    with open(probes, "w", encoding="utf-8") as f:
        json.dump([{"raw": "What are your fastest-selling products every day?"}, {"raw": "ano ang laging ubos"}, {"raw": "asdfghjkl"}], f)
    snap_mem = os.path.join(SNAP, "year1_copy", "memory.json")
    res = _run_native(probes, snap_mem)
    assert not os.path.exists(os.path.join(dst, "plugins")), "plugin folder still present"
    assert not res["banned_modules"], res["banned_modules"]
    print(f"Stage C — plugin code removed from the native system ({len(removed)} files: {', '.join(removed)}); "
          f"runs offline with similarity={res['similarity']}, validator={res['validator']}; no plugin package imported")
    return NATIVE


def _run_native(probes: str, mem: str) -> dict:
    code = _NATIVE_CHECK.format(root=NATIVE, mem=mem, probes=probes)
    env = {k: v for k, v in os.environ.items() if k not in ("PYTHONPATH",)}
    p = subprocess.run([sys.executable, "-I", "-c", code], capture_output=True, text=True, env=env, cwd=NATIVE, timeout=900)
    if p.returncode != 0:
        raise SystemExit("native run failed:\n" + p.stdout + p.stderr)
    return json.loads(p.stdout.strip().splitlines()[-1])


def stage_d() -> dict:
    """Native replacement on the copied memory + post-migration continuity test against the trial system."""
    sys.path.insert(0, ROOT)
    from kelson_brain.core.engine import Engine
    from kelson_brain.core.memory import MemoryStore
    from kelson_brain.plugins import trial_plugins
    from kelson_brain.sim.workload import Workload
    snap_mem = os.path.join(SNAP, "year1_copy", "memory.json")
    before_sha = _sha(snap_mem)
    # probes: a fresh, unseen month of requests (same mix as the year), offline only
    wl = Workload(seed=4242)
    reqs = [r for d in range(1, 31) for r in wl.day(d) if not r.get("tool")]
    probes = os.path.join(NATIVE, "probes.json")
    with open(probes, "w", encoding="utf-8") as f:
        json.dump([{"raw": r["raw"]} for r in reqs], f, ensure_ascii=False)
    # trial system (plugins on) on a copy of the same memory, offline
    trial = Engine(MemoryStore(snap_mem).copy())
    for p in trial_plugins():
        if p.kind not in trial.reg.active:
            trial.reg.use(p)
    trial.online = False
    t_out = [[o["tier"], o["intent"], o["verified"]] for o in (trial.handle(r["raw"], day=999) for r in reqs)]
    # native system (plugins removed), offline, network blocked, in a separate clean process
    n = _run_native(probes, snap_mem)
    n_out = n["answers"]
    after_sha = _sha(snap_mem)
    same = sum(1 for a, b in zip(t_out, n_out) if a[1] == b[1] and a[2] == b[2])

    def score(outs):
        good = 0
        for r, o in zip(reqs, outs):
            good += int(o[0] == "fallback_escalated") if r["truth"] is None else int(o[2] and o[1] == r["truth"])
        return 100 * good / len(reqs)

    def offline_hit(outs):
        return 100 * sum(o[0] in ("tier_1_rule", "tier_2_memory") for o in outs) / len(outs)

    res = {"probes": len(reqs), "same_decision_pct": round(100 * same / len(reqs), 1),
           "trial_correct_pct": round(score(t_out), 1), "native_correct_pct": round(score(n_out), 1),
           "trial_offline_hit_pct": round(offline_hit(t_out), 1), "native_offline_hit_pct": round(offline_hit(n_out), 1),
           "memory_unchanged_on_disk": before_sha == after_sha, "native_modules_clean": not n["banned_modules"],
           "native_similarity": n["similarity"], "native_validator": n["validator"], "memory": n["summary"]}
    with open(os.path.join(RUNTIME, "migration_report.json"), "w", encoding="utf-8") as f:
        json.dump(res, f, indent=1)
    print(f"Stage D — native vs trial on {res['probes']} unseen offline requests: same decision {res['same_decision_pct']}% · "
          f"correct {res['trial_correct_pct']}% (trial) → {res['native_correct_pct']}% (native) · offline hit "
          f"{res['trial_offline_hit_pct']}% → {res['native_offline_hit_pct']}% · copied memory unchanged: {res['memory_unchanged_on_disk']}")
    return res


def main(argv=None):
    ap = argparse.ArgumentParser(description="KELSON AI brain v2 — stages A–D")
    ap.add_argument("stage", choices=["a", "b", "c", "d", "all"])
    ap.add_argument("--days", type=int, default=365)
    a = ap.parse_args(argv)
    if a.stage in ("a", "all"):
        stage_a(a.days)
    if a.stage in ("b", "all"):
        stage_b()
    if a.stage in ("c", "all"):
        stage_c()
    if a.stage in ("d", "all"):
        stage_d()


if __name__ == "__main__":
    main()
