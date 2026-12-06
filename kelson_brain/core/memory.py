"""Four-bucket, human-readable memory (memory.json). Standard library only; no network.

Buckets:
  hard_rules        verified deterministic rules: triggers, canonical response, priority, hits, origin
  aliases_map       typo / abbreviation / synonym / local word  ->  canonical word
  episodic_log      every request: day, ts, raw, normalized, tier, output, verified, retries, used_online_ai
  correction_ledger mistakes, reasons and approved fixes (used as negative checks)
Plus `stats` (summary counters that survive log pruning) and `meta` (schema version).
"""
from __future__ import annotations

import json
import os
import tempfile
import time
from copy import deepcopy

SCHEMA_VERSION = 2
BUCKETS = ("hard_rules", "aliases_map", "episodic_log", "correction_ledger")
ORIGINS = ("seed", "promoted", "custom_native")
TIERS = ("tier_1_rule", "tier_2_memory", "tier_3_online_ai", "fallback_escalated")


def empty_memory() -> dict:
    return {
        "meta": {"schema_version": SCHEMA_VERSION, "created": time.strftime("%Y-%m-%dT%H:%M:%S"), "engine": "native"},
        "hard_rules": [],
        "aliases_map": {},
        "episodic_log": [],
        "correction_ledger": [],
        "stats": {"total_requests": 0, "online_ai_calls": 0, "by_tier": {t: 0 for t in TIERS},
                  "verified": 0, "failed_verification": 0, "retries": 0, "promotions": 0,
                  "pruned_episodes": 0, "daily": []},
        "quarantine": [],
    }


class MemoryStore:
    """Loads/saves memory.json atomically. All reads and writes are local files only."""

    def __init__(self, path: str | None = None, data: dict | None = None):
        self.path = path
        self.data = data if data is not None else (self._load(path) if path and os.path.exists(path) else empty_memory())
        self._check()

    @staticmethod
    def _load(path: str) -> dict:
        with open(path, encoding="utf-8") as f:
            return json.load(f)

    def _check(self) -> None:
        for b in BUCKETS + ("stats", "meta", "quarantine"):
            if b not in self.data:
                self.data[b] = empty_memory()[b]
        if self.data["meta"].get("schema_version") != SCHEMA_VERSION:
            raise ValueError(f"memory.json schema {self.data['meta'].get('schema_version')} != {SCHEMA_VERSION}")

    def save(self, path: str | None = None) -> str:
        path = path or self.path
        if not path:
            raise ValueError("no path to save memory.json")
        os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=os.path.dirname(os.path.abspath(path)), suffix=".tmp")
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            json.dump(self.data, f, ensure_ascii=False, indent=1)
        os.replace(tmp, path)  # atomic: a crash never leaves half a file
        self.path = path
        return path

    def copy(self) -> "MemoryStore":
        return MemoryStore(data=deepcopy(self.data))

    # ---- convenience views ----
    @property
    def rules(self) -> list:
        return self.data["hard_rules"]

    @property
    def aliases(self) -> dict:
        return self.data["aliases_map"]

    @property
    def episodes(self) -> list:
        return self.data["episodic_log"]

    @property
    def corrections(self) -> list:
        return self.data["correction_ledger"]

    @property
    def stats(self) -> dict:
        return self.data["stats"]

    def add_rule(self, triggers: list[str], response: str, origin: str = "seed", priority: int = 5, intent: str = "") -> dict:
        if origin not in ORIGINS:
            raise ValueError("origin must be one of " + ", ".join(ORIGINS))
        rule = {"id": f"r{len(self.rules) + 1:05d}", "intent": intent, "triggers": sorted(set(t for t in triggers if t)),
                "response": response, "priority": priority, "hits": 0, "origin": origin,
                "created": time.strftime("%Y-%m-%dT%H:%M:%S")}
        self.rules.append(rule)
        return rule

    def summary(self) -> dict:
        s = self.stats
        return {"rules": len(self.rules), "aliases": len(self.aliases), "episodes": len(self.episodes),
                "corrections": len(self.corrections), "total_requests": s["total_requests"],
                "online_ai_calls": s["online_ai_calls"]}
