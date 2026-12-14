"""Pillar 1: Normalizer & context builder. Offline, standard library only.

Seed shortcuts mirror the KELSON app's FIX_TL / FIX_ID text-speak fixes (Tagalog, Indonesian) plus common
English shorthand. Owner-taught aliases in memory.json's aliases_map always win over the seed.
"""
from __future__ import annotations

import re
import unicodedata

SEED_ALIASES = {
    # English text-speak
    "u": "you", "ur": "your", "r": "are", "pls": "please", "plz": "please", "thx": "thanks", "ty": "thanks",
    "wat": "what", "wut": "what", "hw": "how", "hm": "how much", "hmm": "how much", "mch": "much",
    "qty": "quantity", "pcs": "pieces", "pc": "piece", "w/": "with", "w/o": "without", "b4": "before",
    "2day": "today", "2moro": "tomorrow", "tmrw": "tomorrow", "yday": "yesterday",
    # Tagalog (from the app's FIX_TL)
    "pano": "paano", "panu": "paano", "musta": "kumusta", "kamusta": "kumusta", "kmusta": "kumusta",
    "san": "saan", "anu": "ano", "nu": "ano", "mgkano": "magkano", "mgknu": "magkano", "magkanu": "magkano",
    "ilan": "ilan", "lng": "lang", "lang": "lang", "nmn": "naman", "nman": "naman", "kc": "kasi", "kse": "kasi",
    "d2": "dito", "dto": "dito", "jan": "diyan", "dyan": "diyan", "sna": "sana", "tlga": "talaga", "tlg": "talaga",
    "mron": "meron", "mern": "meron", "wla": "wala", "wl": "wala", "pde": "pwede", "pwd": "pwede", "pwde": "pwede",
    "bkt": "bakit", "bkit": "bakit", "kelan": "kailan", "kailn": "kailan", "ung": "yung", "un": "yun",
    "paninda": "paninda", "utang": "utang", "benta": "benta",
    # Indonesian (from the app's FIX_ID)
    "gk": "gak", "ga": "gak", "yg": "yang", "dgn": "dengan", "sy": "saya", "tdk": "tidak", "sdh": "sudah",
    "udh": "sudah", "blm": "belum", "brp": "berapa", "brapa": "berapa", "gmn": "gimana", "gmna": "gimana",
    "bgt": "banget", "krn": "karena", "jg": "juga", "aja": "saja", "dmn": "dimana", "knp": "kenapa",
}

_PUNCT = re.compile(r"[^a-z0-9₱ ]+")


def fold(text: str) -> str:
    """Lowercase, strip accents and punctuation, collapse spaces."""
    t = unicodedata.normalize("NFD", str(text or "").lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = t.replace("/", " ")
    t = _PUNCT.sub(" ", t)
    return re.sub(r"\s+", " ", t).strip()


def normalize(text: str, aliases: dict | None = None) -> str:
    """Map each word through the owner's aliases (first) and the seed shortcuts."""
    words = fold(text).split()
    out = []
    for w in words:
        if aliases and w in aliases:
            out.append(aliases[w])
        elif w in SEED_ALIASES:
            out.append(SEED_ALIASES[w])
        else:
            out.append(w)
    return " ".join(" ".join(out).split())


def build_context(norm: str, memory, scorer, k: int = 5) -> dict:
    """Matching rules, the top 3-5 past verified episodes, and corrections that touch this input."""
    words = set(norm.split())
    rules = [r for r in memory.rules if any(t in norm for t in r["triggers"])][:k]
    verified = [e for e in memory.episodes if e.get("verified") and e.get("normalized")]
    episodes = []
    if verified and scorer is not None:
        ranked = scorer.rank(norm, [e["normalized"] for e in verified], k=k)
        episodes = [verified[i] for i, s in ranked if s > 0.2]
    corrections = [c for c in memory.corrections if c.get("pattern") and (c["pattern"] == norm or set(c["pattern"].split()) <= words)]
    return {"rules": rules, "episodes": episodes[:k], "corrections": corrections[:k]}
