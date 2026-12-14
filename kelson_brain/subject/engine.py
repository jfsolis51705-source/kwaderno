"""SubjectSmartEngine — KELSON's offline-first, deterministic chat foundation (Python standard library only).

Flow for every message:
  0. Policy     — off-limits topics (weather forecasts, competitor comparisons, anything not about the store or
                  KELSON) get a short, polite redirect and are never searched online.
  1. Follow-up  — "explain that simpler", "another way", "ulit", "combine with previous topic" reuse the active
                  topic from the 5-turn context window.
  2. Subject    — "Subject: <topic>" (also "Subject - x", "Subject x") locks matching to that bucket, +0.40 boost.
  3. Match      — TF-IDF cosine (words + 5-letter stems) blended with character-trigram overlap over all
                  1,000 questions. >= 0.72 answers; the inferred Subject is noted.
  4. Clarify    — below 0.72 the engine never guesses: it asks "Did you mean…?" with the closest topics and the
                  keyword buckets that fit, and offers teach-back.
Answers rotate through the topic's 10 phrasings without repeating until all 10 were used.
"""
from __future__ import annotations

import json
import math
import os
import random
import re
import shutil
import time
import unicodedata
from collections import Counter, deque
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
THRESHOLD = 0.72
SUBJECT_BOOST = 0.40
CONTEXT_TURNS = 5
MAX_SNAPSHOTS = 10
MAX_LOG = 2000

SUBJECT_RE = re.compile(r"\bsubject\b\s*[:\-–—]?\s*(?P<subj>[^—–?\n]+?)\s*(?:[—–]|\s-\s|\?|\n|$)(?P<rest>.*)", re.I | re.S)
FOLLOW_RE = re.compile(
    r"^\s*(explain (that|it) simpler|simpler|in short|another way|say it another way|give me another way( to say it)?|"
    r"again|one more|more|ulit|isa pa|ibang paraan|paki-?ulit|ano pa|lagi|explain more|what do you mean)\b", re.I)
COMBINE_RE = re.compile(r"\bcombine (it |this )?with (the )?previous( topic)?\b|\bpagsamahin\b", re.I)

# Things KELSON's chat never searches or answers (owner's rule): weather forecasts and competitor comparisons.
WEATHER_RE = re.compile(r"\b(weather|forecast|panahon bukas|ulan bukas|rain tomorrow|temperature|pagasa|bagyo ngayon|typhoon (update|signal|track))\b", re.I)
COMPETITOR_RE = re.compile(r"\b(compare|vs\.?|versus|better than|mas maganda|kumpara)\b.*\b(app|pos|system|loyverse|utak|storehub|growsari|packworks|tindapay|mosaic|dito|shopee|lazada)\b"
                           r"|\b(loyverse|utak pos|storehub|growsari|packworks|tindapay)\b", re.I)
DOMAIN_HINT = re.compile(r"\b(kelson|store|tindahan|sari|stock|sell|sale|benta|utang|credit|product|paninda|price|presyo|receipt|resibo|"
                         r"report|profit|tubo|cash|pera|supplier|customer|suki|offline|sync|barcode|scan|inventory|restock|gcash|puhunan)\b", re.I)

WORD_ALIASES = {
    "u": "you", "ur": "your", "pls": "please", "pano": "paano", "panu": "paano", "mgkano": "magkano", "pde": "pwede",
    "pwd": "pwede", "wla": "wala", "bkt": "bakit", "ung": "yung", "ilagay": "add", "dagdag": "add", "magdagdag": "add",
    "benta": "sale", "sales": "sale", "sell": "sale", "selling": "sale", "magbenta": "sale", "paninda": "product",
    "produkto": "product", "products": "product", "items": "product", "item": "product", "resibo": "receipt",
    "receipts": "receipt", "kasbon": "utang", "pautang": "utang", "credit": "utang", "tubo": "profit", "kita": "profit",
    "puhunan": "capital", "presyo": "price", "prices": "price", "magkano": "price", "expiry": "expired",
    "expiration": "expired", "expire": "expired", "expiring": "expired", "paubos": "restock", "ubos": "restock",
    "ibalik": "return", "sukli": "change", "bilang": "count", "bilangin": "count", "imbentaryo": "inventory",
}
STOP = set("a an the to of in on for and or is are am be i me my we our you your it this that do does how what whats "
           "can could should would please just ba po ko mo ng sa ang na yung naman lang ako ka si kay ni sila ito iyan "
           "with at by from as so want need help".split())


def fold(text: str) -> str:
    t = unicodedata.normalize("NFD", str(text or "").lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9₱ ]+", " ", t)).strip()


def words(text: str, extra_aliases: dict | None = None) -> list[str]:
    al = dict(WORD_ALIASES, **(extra_aliases or {}))
    out = []
    for w in fold(text).split():
        w = al.get(w, w)
        if w and w not in STOP:
            out.append(w)
    return out


def features(text: str, extra_aliases: dict | None = None) -> Counter:
    f: Counter = Counter()
    for w in words(text, extra_aliases):
        f["w:" + w] += 1
        if len(w) > 5:
            f["s:" + w[:5]] += 1       # light stemming: expiration / expired / expiring share "expir"
    return f


def trigrams(text: str) -> set[str]:
    t = " " + " ".join(words(text)) + " "
    return {t[i:i + 3] for i in range(len(t) - 2)}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


# ---------------------------------------------------------------- safe JSON storage
def atomic_write(path: Path, obj) -> None:
    """Write via a temp file + os.replace so a crash never leaves a half-written file."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def read_json(path: Path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return default


class SubjectSmartEngine:
    def __init__(self, root: str | Path = HERE, seed: int | None = None, searcher=None):
        """root: folder holding data/, state/, logs/, backups/. searcher(query) -> [(title, url, snippet)] is an
        optional free web-search function; it is only ever called for in-domain questions the KB can't answer."""
        self.root = Path(root)
        self.kb_path = self.root / "data" / "smart_kb.json"
        self.syn_path = self.root / "data" / "synonyms.json"
        self.hist_path = self.root / "state" / "history.json"
        self.sess_path = self.root / "state" / "session.json"
        self.log_path = self.root / "logs" / "interaction_log.json"
        self.backup_dir = self.root / "backups"
        self.rng = random.Random(seed)
        self.searcher = searcher
        self.kb = read_json(self.kb_path, {"version": 1, "topics": []})
        self.syn = read_json(self.syn_path, {"subjects": {}, "words": {}})
        self.history = read_json(self.hist_path, {})
        sess = read_json(self.sess_path, {"turns": []})
        self.turns = deque(sess.get("turns", []), maxlen=CONTEXT_TURNS)
        self.last_debug: dict = {}
        self._index()

    # ------------------------------------------------------------ index
    def _index(self) -> None:
        self.by_id = {t["topic_id"]: t for t in self.kb["topics"]}
        self.subjects = sorted({t["subject"] for t in self.kb["topics"]})
        self.rows = []  # (topic_id, subject, question, features, trigrams)
        df: Counter = Counter()
        for t in self.kb["topics"]:
            for q in t["questions_10"]:
                body = SUBJECT_RE.sub(lambda m: m.group("rest"), q)  # match on the question itself
                f = features(body, self.syn.get("words"))
                self.rows.append((t["topic_id"], t["subject"], q, f, trigrams(body)))
                df.update(f.keys())
        n = max(1, len(self.rows))
        self.idf = {k: math.log((1 + n) / (1 + c)) + 1 for k, c in df.items()}
        self.vecs = [self._vec(r[3]) for r in self.rows]
        self.rows_by_subject: dict[str, list[int]] = {}
        for i, r in enumerate(self.rows):
            self.rows_by_subject.setdefault(r[1], []).append(i)

    def _vec(self, f: Counter):
        v = {k: (1 + math.log(c)) * self.idf.get(k, 1.0) for k, c in f.items()}
        return v, math.sqrt(sum(x * x for x in v.values())) or 1.0

    # ------------------------------------------------------------ subject trigger
    def normalize_subject(self, phrase: str) -> str | None:
        p = fold(phrase)
        if not p:
            return None
        if p in self.subjects:
            return p
        alias = self.syn.get("subjects", {})
        if p in alias:
            return alias[p]
        for s in self.subjects:  # "sari sari store" / "sari-sari" / "inventory stuff"
            if fold(s) == p or fold(s) in p or p in fold(s):
                return s
        for a, s in alias.items():
            if re.search(rf"\b{re.escape(fold(a))}\b", p):
                return s
        return None

    def extract_subject(self, text: str):
        m = SUBJECT_RE.search(text or "")
        if not m:
            return None, text
        subj = self.normalize_subject(m.group("subj"))
        rest = (m.group("rest") or "").strip() or m.group("subj")
        return subj, rest

    # ------------------------------------------------------------ matching
    def match(self, text: str, subject: str | None = None, k: int = 3):
        """Rank topics for a question. Returns [(score, topic_id, matched_question)], best first."""
        qf = features(text, self.syn.get("words"))
        qv, qn = self._vec(qf)
        qt = trigrams(text)
        idx = self.rows_by_subject.get(subject, []) if subject else range(len(self.rows))
        best: dict[str, tuple[float, str]] = {}
        for i in idx:
            tid, subj, q, _, tri = self.rows[i]
            dv, dn = self.vecs[i]
            cos = sum(w * dv.get(f, 0.0) for f, w in qv.items()) / (qn * dn) if qv else 0.0
            jac = len(qt & tri) / len(qt | tri) if qt and tri else 0.0
            s = 0.65 * cos + 0.35 * jac
            if subject:
                s += SUBJECT_BOOST  # ranked uncapped so ties inside a bucket still resolve; reported capped
            if tid not in best or s > best[tid][0]:
                best[tid] = (s, q)
        ranked = sorted(((s, tid, q) for tid, (s, q) in best.items()), reverse=True)
        return ranked[:k]

    # ------------------------------------------------------------ answers
    def pick_answer(self, user_id: str, topic_id: str) -> tuple[int, str]:
        """Non-repeating 1-of-10 rotation per (user, topic); reshuffles after all 10 were used."""
        t = self.by_id[topic_id]
        key = f"{user_id}|{topic_id}"
        used = self.history.get(key, [])
        n = len(t["answers_10"])
        free = [i for i in range(n) if i not in used]
        if not free:
            used, free = [], list(range(n))
        i = self.rng.choice(free)
        self.history[key] = used + [i]
        return i, t["answers_10"][i]

    def policy(self, text: str) -> str | None:
        if COMPETITOR_RE.search(text):
            return ("I only talk about KELSON and your store, so I don't compare it with other apps. "
                    "Tell me what you want to do and I'll show you how it works here.")
        if WEATHER_RE.search(text) and not re.search(r"\b(prepare|before|stock|tinda|paninda|ready|handa)\b", text, re.I):
            return ("I can't check the weather, but I can help your store get ready: say \"what to stock before a typhoon\" "
                    "or ask about your sales and stock.")
        return None

    def ask(self, text: str, user_id: str = "owner") -> dict:
        """Answer one message. Returns {kind, text, subject, topic_id, confidence, variant, suggestions, ms}."""
        t0 = time.perf_counter()
        raw = str(text or "").strip()
        out = {"kind": "", "text": "", "subject": None, "topic_id": None, "confidence": 0.0, "variant": None,
               "suggestions": [], "inferred_subject": False}
        last = self.turns[-1] if self.turns else None
        blocked = self.policy(raw)
        subj, body = self.extract_subject(raw)
        if not raw:
            out.update(kind="clarify", text="What would you like to know? Start with \"Subject:\" and a topic, like Subject: utang.")
        elif blocked:
            out.update(kind="policy", text=blocked)
        elif COMBINE_RE.search(raw) and len(self.turns) >= 2:
            a, b = self.turns[-1].get("topic_id"), self.turns[-2].get("topic_id")
            if a and b and a != b:
                ta, tb = self.by_id[a], self.by_id[b]
                out.update(kind="combined", topic_id=a, subject=ta["subject"], confidence=1.0,
                           text=f"Putting both together: {tb['core_truth']} And at the same time, {ta['core_truth'][0].lower() + ta['core_truth'][1:]}")
        elif FOLLOW_RE.search(raw) and last and last.get("topic_id") and len(fold(raw).split()) <= 8:
            tid = last["topic_id"]
            v, ans = self.pick_answer(user_id, tid)
            simple = re.search(r"simpl|short|maikli", raw, re.I)
            text_ = self.by_id[tid]["answers_10"][8] if simple else ans  # the "summary" phrasing for "simpler"
            out.update(kind="followup", topic_id=tid, subject=self.by_id[tid]["subject"], confidence=1.0,
                       variant=(9 if simple else v + 1), text=text_)
        if not out["kind"]:
            ranked = self.match(body, subj) if subj else self.match(raw)
            top = ranked[0] if ranked else (0.0, None, None)
            score, tid = top[0], top[1]
            # a close runner-up from a different topic means "not sure": ask instead of guessing
            close = len(ranked) > 1 and ranked[1][0] >= score - 0.03 and not subj
            vague = len(words(body if subj else raw)) <= 1 and score < 0.9   # one word ("expiration", "sync"): ask which part
            score = min(1.0, score)
            if tid and score >= THRESHOLD and not close and not vague:
                v, ans = self.pick_answer(user_id, tid)
                s = self.by_id[tid]["subject"]
                out.update(kind="answer", topic_id=tid, subject=s, confidence=round(score, 3), variant=v + 1, text=ans,
                           inferred_subject=not subj)
            else:
                out.update(kind="clarify", confidence=round(score, 3), subject=subj)
                out["suggestions"] = self.suggest(raw, ranked)
                out["text"] = self.clarify_text(raw, out["suggestions"], subj)
                if self.searcher and DOMAIN_HINT.search(raw) and not blocked:
                    out["web"] = self.web(raw)
        out["ms"] = round((time.perf_counter() - t0) * 1000, 2)
        self._remember(raw, out, user_id)
        return out

    def suggest(self, raw: str, ranked=None) -> list[dict]:
        """Closest topics (even below the threshold) + keyword buckets that fit, so the user can say what they meant."""
        ranked = ranked if ranked is not None else self.match(raw)
        sugg = [{"topic_id": tid, "title": self.by_id[tid]["title"], "subject": self.by_id[tid]["subject"],
                 "ask": self.by_id[tid]["questions_10"][0], "score": round(s, 3)} for s, tid, _ in ranked if s >= 0.15][:3]
        ws = set(words(raw))
        buckets = [s for s in self.subjects if ws & set(words(s))]
        for a, s in self.syn.get("subjects", {}).items():
            if ws & set(words(a)) and s not in buckets:
                buckets.append(s)
        for s in sugg:
            if s["subject"] not in buckets:
                buckets.append(s["subject"])
        if sugg:
            sugg[0]["keywords"] = [f"Subject: {b}" for b in buckets[:3]]
        return sugg

    def clarify_text(self, raw: str, sugg: list[dict], subj: str | None) -> str:
        if sugg:
            lines = "\n".join(f"• {s['ask']}" for s in sugg)
            keys = ", ".join(sugg[0].get("keywords", [])[:3])
            return (f"I want to get this right. Did you mean one of these?\n{lines}"
                    + (f"\nOr start with a keyword, like {keys}." if keys else "")
                    + "\nIf it's something new, type /teach and I'll save the answer.")
        hint = ", ".join(f"Subject: {s}" for s in (["utang", "inventory", "selling"] if not subj else [subj]))
        return f"I'm not sure what you're asking yet. Can you add a keyword, like {hint}?"

    def web(self, raw: str) -> list:
        try:
            res = self.searcher(raw) or []
        except Exception:
            return []
        return [{"n": i + 1, "title": t, "url": u, "snippet": s} for i, (t, u, s) in enumerate(res[:3])]

    # ------------------------------------------------------------ memory, logs
    def _remember(self, raw: str, out: dict, user_id: str) -> None:
        if out.get("topic_id"):
            self.turns.append({"q": raw[:200], "subject": out["subject"], "topic_id": out["topic_id"], "at": now_iso()})
        self.last_debug = {"query": raw, **{k: out.get(k) for k in ("kind", "subject", "topic_id", "confidence", "variant", "ms")},
                           "subject_trigger": bool(SUBJECT_RE.search(raw)), "inferred_subject": out.get("inferred_subject")}
        log = read_json(self.log_path, [])
        log.append({"at": now_iso(), "user": user_id, **self.last_debug})
        atomic_write(self.log_path, log[-MAX_LOG:])
        atomic_write(self.hist_path, self.history)
        atomic_write(self.sess_path, {"turns": list(self.turns)})

    def debug(self) -> dict:
        return dict(self.last_debug)

    def list_subjects(self) -> dict:
        c = Counter(t["subject"] for t in self.kb["topics"])
        return {s: c[s] for s in self.subjects}

    def backup(self, reason: str = "manual") -> Path:
        self.backup_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        dest = self.backup_dir / f"smart_kb_{stamp}_{re.sub(r'[^a-z0-9]+', '-', reason.lower())}.json"
        shutil.copyfile(self.kb_path, dest)
        snaps = sorted(self.backup_dir.glob("smart_kb_*.json"))
        for old in snaps[:-MAX_SNAPSHOTS]:
            old.unlink()
        return dest

    # ------------------------------------------------------------ teach-back
    def teach(self, subject: str, question: str, core_truth: str, answers: list[str] | None = None) -> str:
        """Save a new Q&A permanently: 10 question slots and 10 answer slots built from one core truth."""
        subject = self.normalize_subject(subject) or fold(subject) or "general"
        if self.kb_path.exists():
            self.backup("before-teach")
        nums = [int(t["topic_id"][1:]) for t in self.kb["topics"] if t["topic_id"][1:].isdigit()]
        tid = f"T{(max(nums) + 1 if nums else 1):03d}"
        q = question.strip().rstrip("?")
        qs = [q + "?", f"Subject: {subject} — {q}?", f"{q}, paano?", f"Pano ba {q}?", f"Help: {q}", f"{q} please",
              f"Quick question: {q}?", f"Tanong lang: {q}?", f"Can you explain {q}?", f"What about {q}?"]
        c = core_truth.strip().rstrip(".")
        lc = c[0].lower() + c[1:]
        auto = [f"{c}.", f"Here's the short answer: {lc}.", f"Simply put, {lc}.", f"The rule is: {lc}.",
                f"From what you taught me: {lc}.", f"Easy lang: {lc}.", f"What works: {lc}.",
                f"Remember this: {lc}.", f"In one line: {lc}.", f"Para sigurado: {lc}."]
        ans = (list(answers or []) + auto)[:10]
        topic = {"topic_id": tid, "subject": subject, "node": "Gemini", "title": q[:60], "synonyms": [],
                 "core_truth": c + ".", "questions_10": qs, "answers_10": ans, "taught_at": now_iso()}
        self.kb["topics"].append(topic)
        atomic_write(self.kb_path, self.kb)
        self._index()
        return tid
