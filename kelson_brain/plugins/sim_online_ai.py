"""Trial plugin (simulation only): a stand-in for an online model at Tier 3.

It does NOT call the internet. It answers from the workload's answer bank with realistic faults
(mostly right, sometimes the wrong topic, sometimes a malformed reply) so the 5% gate, the verifier and the
retry cap are exercised honestly. In live use, replace it with a real online adapter that has online=True."""
from __future__ import annotations

import random

from kelson_brain.core.plugin_api import FallbackPlugin


class SimulatedOnlineAI(FallbackPlugin):
    name = "simulated-online-ai"
    online = True

    def __init__(self, oracle, seed: int = 7, p_wrong: float = 0.04, p_malformed: float = 0.04):
        self.oracle = oracle          # raw text -> (intent, answer) or None; truth-aware, simulation only
        self.rng = random.Random(seed)
        self.p_wrong, self.p_malformed = p_wrong, p_malformed

    def available(self):
        return True, "simulation stand-in (no network)"

    def answer(self, norm: str, context: dict):
        roll = self.rng.random()
        if roll < self.p_malformed:
            return self.rng.choice([None, {"text": ""}, {"text": "As an AI language model I cannot", "intent": "x", "confidence": 0.9}, "plain string"])
        found = self.oracle(context.get("raw", norm), wrong=roll < self.p_malformed + self.p_wrong)
        if not found:
            return None
        intent, text = found
        return {"text": text, "intent": intent, "confidence": 0.8}
