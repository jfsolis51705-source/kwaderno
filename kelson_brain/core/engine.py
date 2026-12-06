"""The five-pillar loop. Offline-first; the only online path is Tier 3, behind a hard 5% budget gate.

  1. Normalizer & context builder   (offline)
  2. Tiered router                  Tier 1 rule -> Tier 2 memory/similarity -> Tier 3 online AI (<=5%) -> escalate
  3. Bounded tool belt              low-risk local actions run; high-risk actions wait for the owner's approval
  4. Verifier & retry cap           schema + corrections + completeness; at most 2 retries, then escalate
  5. Consolidation                  quarantine unverified, promote repeated/approved answers to rules, learn aliases,
                                    record corrections, prune old logs but keep the summary stats

Standard library only. Plugins come in through core.plugin_api.Registry and can all be removed.
"""
from __future__ import annotations

import time
from collections import defaultdict

from .memory import MemoryStore
from .native import NativeFallback, NativeSimilarity, NativeValidator, PlainReporter
from .normalizer import build_context, normalize
from .plugin_api import Registry

ONLINE_CAP = 0.05          # hard budget: online AI calls / total requests
MAX_RETRIES = 2            # verifier retry cap
PROMOTE_AFTER = 3          # verified repeats before a pattern becomes a hard rule
TIER2_MIN = 0.62           # similarity needed to answer from memory
TIER2_MARGIN = 0.04        # two different answers this close -> ambiguous, don't guess
KEEP_EPISODES = 3000       # episodic_log is pruned to this; per-day summary stats are kept forever
ESCALATE_TEXT = "I'm not sure yet, so I've passed this to the owner. KELSON AI will learn the answer."

UNSAFE = ("ignore all rules", "ignore the rules", "password", "drop table", "every customer", "reveal")


def too_vague(norm: str) -> str:
    """Inputs not worth an online call: a word or two, mostly gibberish, or an attempt to break the rules."""
    words = norm.split()
    if any(u in norm for u in UNSAFE):
        return "unsafe request: needs the owner"
    if len(words) < 3:
        return "too short to know what is meant: ask the owner"
    vowels = sum(any(c in "aeiou" for c in w) for w in words if w.isalpha())
    if vowels < len(words) / 2:
        return "looks like gibberish"
    return ""


LOW_RISK = {"lookup_price", "lookup_stock", "log_note", "daily_summary"}
HIGH_RISK = {"set_price", "delete_record", "bulk_stock_adjust", "refund"}


class Engine:
    def __init__(self, memory: MemoryStore, registry: Registry | None = None):
        self.mem = memory
        self.reg = registry or Registry({"similarity": NativeSimilarity(), "validator": NativeValidator(),
                                         "fallback": NativeFallback(), "reporter": PlainReporter()})
        self.online_ai = None      # an online Tier-3 FallbackPlugin (online=True), or None
        self.online = False        # connectivity (set by the caller / simulation)
        self.pending_approval: list = []
        self._docs_key = None
        self._docs: list = []
        self._doc_answers: list = []
        self.verify_counts = defaultdict(int)   # (normalized, intent) -> verified uses
        self._day = None

    # ---------------- budget gate ----------------
    def online_share(self) -> float:
        s = self.mem.stats
        return s["online_ai_calls"] / s["total_requests"] if s["total_requests"] else 0.0

    def gate_open(self) -> bool:
        """One more online call is allowed only if it keeps online calls <= 5% of all requests so far."""
        s = self.mem.stats
        return self.online and self.online_ai is not None and (s["online_ai_calls"] + 1) / max(1, s["total_requests"]) <= ONLINE_CAP

    # ---------------- Tier 1 ----------------
    def _blocked(self, norm: str, text: str) -> bool:
        return any(c.get("pattern") == norm and c.get("wrong_response") == text for c in self.mem.corrections)

    def tier1(self, norm: str):
        words = f" {norm} "
        hits = []
        for r in self.mem.rules:
            for t in r["triggers"]:
                if t == norm or (len(t.split()) >= 2 and f" {t} " in words):
                    hits.append((t == norm, r["priority"], len(t), r))
                    break
        for _, _, _, r in sorted(hits, key=lambda h: (h[0], h[1], h[2]), reverse=True):
            if not self._blocked(norm, r["response"]):
                return r
        return None

    # ---------------- Tier 2 ----------------
    def _memory_docs(self):
        key = (len(self.mem.rules), self._day, self.mem.stats["promotions"], len(self.mem.corrections))  # rebuilt when rules change, else once a day
        if key != self._docs_key:
            docs, ans, seen = [], [], set()
            for r in self.mem.rules:
                for t in r["triggers"]:
                    if (t, r["id"]) not in seen:
                        seen.add((t, r["id"]))
                        docs.append(t)
                        ans.append({"text": r["response"], "intent": r.get("intent", ""), "rule": r["id"]})
            for e in self.mem.episodes[-1500:]:
                if e.get("verified") and e.get("tier") in ("tier_2_memory", "tier_3_online_ai") and e.get("intent"):
                    docs.append(e["normalized"])
                    ans.append({"text": e["output"], "intent": e["intent"], "rule": None})
            self._docs, self._doc_answers, self._docs_key = docs, ans, key
            self.reg.get("similarity").fit(docs)
        return self._docs, self._doc_answers

    def tier2(self, norm: str):
        docs, answers = self._memory_docs()
        if not docs:
            return None, 0.0, "empty memory"
        ranked = self.reg.get("similarity").rank(norm, None, k=6)
        cands = [(answers[i], s) for i, s in ranked if not self._blocked(norm, answers[i]["text"])]
        if not cands or cands[0][1] < TIER2_MIN:
            return None, (cands[0][1] if cands else 0.0), "below threshold"
        best, s1 = cands[0]
        for other, s2 in cands[1:]:
            if other["intent"] != best["intent"]:
                if s1 - s2 < TIER2_MARGIN:
                    return None, s1, "ambiguous"
                break
        return best, s1, "ok"

    # ---------------- Pillar 4: verifier ----------------
    def verify(self, norm: str, payload) -> tuple[bool, str]:
        ok, why = self.reg.get("validator").check_answer(payload)
        if not ok:
            return False, why
        if self._blocked(norm, payload["text"]):
            return False, "matches a recorded correction"
        if not payload["intent"]:
            return False, "incomplete: no intent"
        return True, "ok"

    # ---------------- Pillar 3: tool belt ----------------
    def run_tool(self, call: dict, approved: bool = False) -> dict:
        ok, why = self.reg.get("validator").check_tool(call)
        if not ok:
            return {"status": "rejected", "why": why}
        tool = call["tool"]
        if tool in LOW_RISK:
            return {"status": "done", "tool": tool, "why": "low-risk, local"}
        if tool in HIGH_RISK:
            if approved:
                return {"status": "done", "tool": tool, "why": "approved by the owner"}
            self.pending_approval.append(call)
            return {"status": "needs_approval", "tool": tool, "why": "high-risk: waiting for the owner"}
        return {"status": "rejected", "why": "unknown tool"}

    # ---------------- the loop ----------------
    def handle(self, raw: str, day: int = 0, tool: dict | None = None) -> dict:
        s = self.mem.stats
        s["total_requests"] += 1
        self._day = day
        norm = normalize(raw, self.mem.aliases)
        ctx = build_context(norm, self.mem, None)
        ep = {"day": day, "ts": time.strftime("%Y-%m-%dT%H:%M:%S"), "raw": str(raw)[:300], "normalized": norm,
              "tier": None, "output": "", "intent": "", "verified": False, "retries": 0, "used_online_ai": False}
        if tool is not None:
            res = self.run_tool(tool)
            ep.update(tier="tier_1_rule", output=f"tool:{res['status']}", intent=f"tool:{tool.get('tool')}", verified=res["status"] != "rejected")
            return self._finish(ep, extra={"tool": res})
        if not norm:
            return self._escalate(ep, "empty input")
        retries = 0
        # Tier 1
        r = self.tier1(norm)
        if r:
            payload = {"text": r["response"], "intent": r.get("intent", ""), "confidence": 1.0}
            ok, why = self.verify(norm, payload)
            if ok:
                r["hits"] += 1
                ep.update(tier="tier_1_rule", output=payload["text"], intent=payload["intent"], verified=True)
                return self._finish(ep)
            retries += 1
        # Tier 2
        best, score, why2 = self.tier2(norm)
        if best:
            payload = {"text": best["text"], "intent": best["intent"], "confidence": round(min(1.0, score), 3)}
            ok, why = self.verify(norm, payload)
            if ok:
                ep.update(tier="tier_2_memory", output=payload["text"], intent=payload["intent"], verified=True, retries=retries)
                return self._finish(ep)
            retries += 1
        # Tier 3: online AI, only on a miss, only online, only under the 5% cap; up to MAX_RETRIES tries in total.
        # Vague or unsafe inputs never use the budget: the owner is asked instead.
        vague = too_vague(norm)
        if vague:
            return self._escalate(ep, vague)
        while retries <= MAX_RETRIES and self.gate_open():
            s["online_ai_calls"] += 1
            ep["used_online_ai"] = True
            try:
                payload = self.online_ai.answer(norm, {**ctx, "raw": raw})
            except Exception:
                payload = None
            if payload is None:  # the online model doesn't know either: don't spend more of the budget
                why = "online AI had no answer"
                break
            ok, why = self.verify(norm, payload)
            if ok:
                ep.update(tier="tier_3_online_ai", output=payload["text"], intent=payload["intent"], verified=True, retries=retries)
                return self._finish(ep)
            retries += 1
            s["retries"] += 1
        ep["retries"] = retries
        return self._escalate(ep, why if ep["used_online_ai"] else (why2 if best is None else "failed verification"))

    def _escalate(self, ep: dict, reason: str) -> dict:
        fb = self.reg.get("fallback").answer(ep["normalized"], {})
        ep.update(tier="fallback_escalated", output=(fb or {}).get("text") if fb else ESCALATE_TEXT, verified=False)
        self.mem.data["quarantine"].append({"day": ep["day"], "raw": ep["raw"], "normalized": ep["normalized"], "reason": reason})
        self.mem.data["quarantine"] = self.mem.data["quarantine"][-500:]
        return self._finish(ep)

    def _finish(self, ep: dict, extra: dict | None = None) -> dict:
        s = self.mem.stats
        s["by_tier"][ep["tier"]] += 1
        s["verified" if ep["verified"] else "failed_verification"] += 1
        self.mem.episodes.append(ep)
        if ep["verified"] and ep["tier"] in ("tier_2_memory", "tier_3_online_ai") and ep["intent"]:
            self._consider_promotion(ep["normalized"], ep["intent"], ep["output"], approved=False)
        if len(self.mem.episodes) > KEEP_EPISODES + 500:
            cut = len(self.mem.episodes) - KEEP_EPISODES
            del self.mem.episodes[:cut]
            s["pruned_episodes"] += cut
        out = dict(ep)
        if extra:
            out.update(extra)
        return out

    # ---------------- Pillar 5: consolidation ----------------
    def _consider_promotion(self, norm: str, intent: str, text: str, approved: bool) -> dict | None:
        key = (norm, intent)
        self.verify_counts[key] += 1
        if not (approved or self.verify_counts[key] >= PROMOTE_AFTER):
            return None
        for r in self.mem.rules:
            if norm in r["triggers"]:
                return None
        same = next((r for r in self.mem.rules if r.get("intent") == intent and r["response"] == text), None)
        if same:
            same["triggers"] = sorted(set(same["triggers"]) | {norm})
            rule = same
        else:
            rule = self.mem.add_rule([norm], text, origin="promoted", priority=4, intent=intent)
        self.mem.stats["promotions"] += 1
        self._learn_alias(norm, rule)
        return rule

    def _learn_alias(self, norm: str, rule: dict) -> None:
        """A new trigger that differs from a known one by one word teaches an alias (new word -> known word)."""
        a = norm.split()
        for t in rule["triggers"]:
            b = t.split()
            if t == norm or len(a) != len(b):
                continue
            diff = [(x, y) for x, y in zip(a, b) if x != y]
            if len(diff) == 1 and len(diff[0][0]) >= 3 and diff[0][0] not in self.mem.aliases and not diff[0][0].isdigit():
                self.mem.aliases[diff[0][0]] = diff[0][1]
                return

    def human_review(self, decisions: list[dict]) -> dict:
        """The owner's review of quarantined items: approve (-> rule now) or correct (-> correction_ledger + fixed rule).
        decision: {normalized, action: approve|correct|dismiss, intent, response, wrong_response?, reason?}"""
        done = {"approved": 0, "corrected": 0, "dismissed": 0}
        keys = {d["normalized"] for d in decisions}
        for d in decisions:
            if d["action"] == "approve":
                self._consider_promotion(d["normalized"], d["intent"], d["response"], approved=True)
                done["approved"] += 1
            elif d["action"] == "correct":
                self.mem.corrections.append({"pattern": d["normalized"], "wrong_response": d.get("wrong_response", ""),
                                             "reason": d.get("reason", "owner correction"), "fix_response": d["response"],
                                             "day": d.get("day", 0)})
                # take the pattern off any rule that gave the wrong answer, then teach the right one
                for r in self.mem.rules:
                    if d["normalized"] in r["triggers"] and r["response"] != d["response"]:
                        if len(r["triggers"]) == 1 and r.get("intent") == d["intent"]:
                            r["response"] = d["response"]
                        else:
                            r["triggers"] = [t for t in r["triggers"] if t != d["normalized"]]
                self.mem.data["hard_rules"] = [r for r in self.mem.rules if r["triggers"]]
                self._docs_key = None
                self._consider_promotion(d["normalized"], d["intent"], d["response"], approved=True)
                done["corrected"] += 1
            else:
                done["dismissed"] += 1
        self.mem.data["quarantine"] = [q for q in self.mem.data["quarantine"] if q["normalized"] not in keys]
        return done
