"""Stage A: simulate one year (365 days) of a store owner using KELSON AI.

Each day: 10-50 requests (routine / variant / ambiguous / error / action); online on most days, offline on
Sundays and some bad-signal days. Weekly, the owner reviews the quarantine (approves right answers, corrects
wrong ones) and spot-checks a few answered requests. Correctness is measured against the workload's truth;
the engine itself never sees the truth."""
from __future__ import annotations

import json
import os
import time

from kelson_brain.core.engine import Engine
from kelson_brain.core.memory import MemoryStore, empty_memory
from kelson_brain.core.normalizer import normalize
from kelson_brain.sim.workload import Workload

CHECKPOINTS = (1, 30, 90, 180, 365)


def seeded_memory(wl: Workload) -> MemoryStore:
    mem = MemoryStore(data=empty_memory())
    for b in wl.seed_rules():
        mem.add_rule([normalize(b["phrasings"][0])], b["answer"], origin="seed", priority=5, intent=b["intent"])
    return mem


def _correct(req: dict, res: dict) -> bool:
    if req["kind"] == "action":
        return res.get("tool", {}).get("status") in ("done", "needs_approval") and (
            not req["high"] or res["tool"]["status"] == "needs_approval")
    if req["truth"] is None:  # ambiguous / error: the right move is to not guess
        return res["tier"] == "fallback_escalated"
    return res["verified"] and res["intent"] == req["truth"]


def run_year(engine: Engine, wl: Workload, days: int = 365, report=print, review_every: int = 7) -> dict:
    s = engine.mem.stats
    rows, cum = [], {"total": 0, "offline": 0, "online": 0, "verified": 0, "correct": 0}
    week_wrong = []
    t0 = time.time()
    for day in range(1, days + 1):
        engine.online = wl.online_today(day)
        reqs = wl.day(day)
        wl.expose(reqs)
        d = {"total": 0, "offline": 0, "online": 0, "verified": 0, "correct": 0}
        for req in reqs:
            res = engine.handle(req["raw"], day=day, tool=req.get("tool"))
            ok = _correct(req, res)
            d["total"] += 1
            d["online"] += int(res["used_online_ai"])
            d["offline"] += int(res["tier"] in ("tier_1_rule", "tier_2_memory"))
            d["verified"] += int(res["verified"])
            d["correct"] += int(ok)
            if req.get("truth") and not str(req["truth"]).startswith("tool:"):
                week_wrong.append((req, res, ok))
        for k in cum:
            cum[k] += d[k]
        # weekly owner review: quarantine first, then a spot check of up to 5 answered requests
        if day % review_every == 0:
            decisions, seen = [], set()
            for req, res, ok in week_wrong:
                n = res["normalized"]
                if n in seen or not n:
                    continue
                if res["tier"] == "fallback_escalated" and len(decisions) < 25:
                    decisions.append({"normalized": n, "action": "approve", "intent": req["truth"], "response": req["answer"], "day": day})
                    seen.add(n)
            spot = [(r, x) for r, x, ok in week_wrong if not ok and x["verified"]][:5]
            for req, res in spot:
                if res["normalized"] in seen:
                    continue
                decisions.append({"normalized": res["normalized"], "action": "correct", "intent": req["truth"], "response": req["answer"],
                                  "wrong_response": res["output"], "reason": "owner spot check: wrong topic", "day": day})
                seen.add(res["normalized"])
            engine.human_review(decisions)
            week_wrong = []
        row = {"day": day, "total": cum["total"], "requests_today": d["total"], "online_today": engine.online,
               "offline_hit_pct": 100 * cum["offline"] / cum["total"], "online_ai_pct": 100 * s["online_ai_calls"] / s["total_requests"],
               "verified_pct": 100 * cum["verified"] / cum["total"], "correct_pct": 100 * cum["correct"] / cum["total"],
               "today_offline_hit_pct": 100 * d["offline"] / max(1, d["total"]), "today_correct_pct": 100 * d["correct"] / max(1, d["total"]),
               "retries": s["retries"], "promotions": s["promotions"], "rules": len(engine.mem.rules), "aliases": len(engine.mem.aliases),
               "corrections": len(engine.mem.corrections)}
        s["daily"].append({k: (round(v, 2) if isinstance(v, float) else v) for k, v in row.items()})
        rows.append(row)
        if day in CHECKPOINTS:
            report(engine.reg.get("reporter").checkpoint(row))
    final = rows[-1]
    return {"checkpoints": [r for r in rows if r["day"] in CHECKPOINTS], "final": final, "days": days,
            "online_cap_ok": final["online_ai_pct"] <= 5.0, "by_tier": dict(s["by_tier"]), "seconds": round(time.time() - t0, 1),
            "plugins": engine.reg.notes, "memory": engine.mem.summary()}


def write_report(result: dict, folder: str) -> tuple[str, str]:
    os.makedirs(folder, exist_ok=True)
    jp = os.path.join(folder, "year1_report.json")
    with open(jp, "w", encoding="utf-8") as f:
        json.dump(result, f, indent=1)
    lines = ["# KELSON AI — 1-year simulation", "",
             f"Days: {result['days']} · requests: {result['final']['total']} · run time: {result['seconds']} s", "",
             "| Day | Requests | Offline hit | Online AI | Verified | Correct | Retries | Promotions | Rules |",
             "|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
    for r in result["checkpoints"]:
        lines.append(f"| {r['day']} | {r['total']} | {r['offline_hit_pct']:.1f}% | {r['online_ai_pct']:.2f}% | {r['verified_pct']:.1f}% | "
                     f"{r['correct_pct']:.1f}% | {r['retries']} | {r['promotions']} | {r['rules']} |")
    lines += ["", f"Final online AI share: **{result['final']['online_ai_pct']:.2f}%** (cap 5.00%: {'OK' if result['online_cap_ok'] else 'OVER'})",
              f"Requests by tier: {result['by_tier']}", "", "Plugins: " + "; ".join(result["plugins"])]
    mp = os.path.join(folder, "year1_report.md")
    with open(mp, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    return jp, mp
