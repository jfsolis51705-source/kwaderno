"""Our own native replacements (standard library only). These stay after the trial plugins are removed.

- NativeSimilarity: TF-IDF over word unigrams + character 3-grams, cosine similarity (Tier 2).
- NativeValidator:  strict payload checks for answers and tool calls (Verifier).
- NativeFallback:   safe offline answer + human escalation when nothing local is good enough.
- PlainReporter:    plain-text checkpoint report.
"""
from __future__ import annotations

import math
import re
from collections import Counter

from .plugin_api import FallbackPlugin, ReporterPlugin, SimilarityPlugin, ValidatorPlugin


def _feats(text: str) -> Counter:
    t = f" {text} "
    feats = Counter(f"w:{w}" for w in text.split())
    for w in text.split():
        p = f" {w} "
        feats.update(f"c:{p[i:i + 3]}" for i in range(max(1, len(p) - 2)))
    return feats


class NativeSimilarity(SimilarityPlugin):
    name = "native-tfidf"

    def __init__(self):
        self._docs: list[str] = []
        self._vecs: list[dict] = []
        self._norms: list[float] = []
        self._idf: dict = {}

    def available(self) -> tuple[bool, str]:
        return True, "built in (standard library)"

    def fit(self, docs: list[str]) -> None:
        self._docs = list(docs)
        df = Counter()
        tfs = [_feats(d) for d in self._docs]
        for tf in tfs:
            df.update(tf.keys())
        n = max(1, len(self._docs))
        self._idf = {f: math.log((1 + n) / (1 + c)) + 1.0 for f, c in df.items()}
        self._vecs, self._norms = [], []
        for tf in tfs:
            v = {f: (1 + math.log(c)) * self._idf[f] for f, c in tf.items()}
            self._vecs.append(v)
            self._norms.append(math.sqrt(sum(x * x for x in v.values())) or 1.0)

    def _vec(self, text: str) -> tuple[dict, float]:
        tf = _feats(text)
        v = {f: (1 + math.log(c)) * self._idf.get(f, 1.0) for f, c in tf.items()}
        return v, math.sqrt(sum(x * x for x in v.values())) or 1.0

    def rank(self, query: str, docs: list[str] | None = None, k: int = 5) -> list[tuple[int, float]]:
        if docs is not None and docs != self._docs:
            self.fit(docs)
        if not self._docs:
            return []
        q, qn = self._vec(query)
        scores = []
        for i, (v, n) in enumerate(zip(self._vecs, self._norms)):
            dot = sum(w * v.get(f, 0.0) for f, w in q.items())
            scores.append((i, dot / (qn * n)))
        scores.sort(key=lambda x: -x[1])
        return scores[:k]


class NativeValidator(ValidatorPlugin):
    name = "native-validator"
    MAX_LEN = 600
    _BAD = re.compile(r"(?i)\b(as an ai|i am an ai|language model|claude|chatgpt|gemini|openai|anthropic)\b")

    def available(self) -> tuple[bool, str]:
        return True, "built in (standard library)"

    def check_answer(self, payload) -> tuple[bool, str]:
        if not isinstance(payload, dict):
            return False, "answer is not an object"
        for key, typ in (("text", str), ("intent", str), ("confidence", (int, float))):
            if key not in payload:
                return False, f"missing field: {key}"
            if not isinstance(payload[key], typ) or isinstance(payload[key], bool):
                return False, f"wrong type: {key}"
        text = payload["text"].strip()
        if not text:
            return False, "empty answer"
        if len(text) > self.MAX_LEN:
            return False, "answer too long"
        if not 0.0 <= float(payload["confidence"]) <= 1.0:
            return False, "confidence out of range"
        if self._BAD.search(text):
            return False, "names an outside AI or brand (KELSON AI only)"
        return True, "ok"

    def check_tool(self, payload) -> tuple[bool, str]:
        if not isinstance(payload, dict) or not isinstance(payload.get("tool"), str) or not isinstance(payload.get("args"), dict):
            return False, "tool call must be {tool: str, args: object}"
        return True, "ok"


class NativeFallback(FallbackPlugin):
    name = "native-fallback"

    def available(self) -> tuple[bool, str]:
        return True, "built in (standard library)"

    def answer(self, norm: str, context: dict):
        return None  # nothing generated offline: the router escalates to a human instead of guessing


class PlainReporter(ReporterPlugin):
    name = "plain-report"

    def available(self) -> tuple[bool, str]:
        return True, "built in (standard library)"

    def checkpoint(self, row: dict) -> str:
        return (f"Day {row['day']:>3}: requests {row['total']:>6} | offline hit {row['offline_hit_pct']:5.1f}% | "
                f"online AI {row['online_ai_pct']:4.2f}% | verified {row['verified_pct']:5.1f}% | correct {row['correct_pct']:5.1f}% | "
                f"retries {row['retries']:>4} | promotions {row['promotions']:>4} | rules {row['rules']:>4}")
