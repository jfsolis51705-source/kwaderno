"""KELSON Brain engine: a self-learning conversational system in pure Python (standard library only).

Tier 1  deterministic rules + memory (commands, slot parsing, synonyms, data_records, logbook, context)
Tier 2  lexical similarity (TF-IDF cosine + difflib) over qa_memory
Tier 3  teach-back (ask the user, save permanently, grow variations, learn synonyms)
Tier 4  neural_fallback stub, disabled by default, never writes brain.json
See CLAUDE.md for the locked schema and rules.
"""
import copy
import csv
import datetime as dt
import difflib
import io
import json
import math
import os
import re
import shutil
import threading
from collections import Counter, deque

ENABLE_NEURAL_FALLBACK = False  # Tier 4: flip manually only. It can never write brain.json.

LOCKED_KEYS = ("data_records", "qa_memory", "logbook", "synonyms", "settings")
DEFAULT_SETTINGS = {
    "similarity_threshold": 0.55,
    "variation_learn_min": 0.50,
    "variation_learn_max": 0.85,
    "fuzzy_min_ratio": 0.82,
    "merge_similarity": 0.80,
    "low_stock_level": 5,
    "context_window": 5,
    "max_snapshots": 10,
    "currency": "₱",
}
TUNABLE = ("similarity_threshold", "variation_learn_min", "variation_learn_max", "fuzzy_min_ratio")
BASE_SYNONYMS = {
    "qty": "quantity", "pcs": "pieces", "pc": "piece", "php": "peso", "pesos": "peso", "rs": "rupee", "rupees": "rupee",
    "magkano": "how much", "presyo": "price", "ilan": "how many", "kitne": "how many", "kitna": "how much",
    "stocks": "stock", "inventory": "stock", "cost": "price", "costs": "price", "u": "you", "ur": "your", "pls": "please",
    "wats": "what is", "whats": "what is", "hw": "how",
}
STOP = set("a an the is are am do does did to of in on at for and or it this that be been i me my we our you your "
           "can could would will should please po ba na ang ng sa mga ko mo kayo ka hi hello hey just what how where when why who which "
           "there any has have get got tell know there's what's".split())
PRONOUN_RE = re.compile(r"\b(it|that|this|them|those|these|the first one|the second one|the third one|the last one|"
                        r"the other one|first one|second one|last one|both)\b")
ORDINAL = {"first": 0, "second": 1, "third": 2, "last": -1}
OPENERS = ["", "Sure! ", "Got it. ", "Okay. ", "Alright. ", "Here you go: ", "Of course. "]
ITEM_WORDS = {"left", "stock", "quantity", "how", "many", "much", "price", "notes", "note", "piece", "pieces", "peso", "rupee"}


def now_iso():
    return dt.datetime.now().replace(microsecond=0).isoformat()


def neural_fallback(query, context):
    """Tier 4 interface. Disabled by default; returns None. If enabled, it may only return text: never write memory."""
    if not ENABLE_NEURAL_FALLBACK:
        return None
    return None  # plug a model in here deliberately; the engine treats its output as a suggestion only


class Brain:
    def __init__(self, path="brain.json", backups_dir=None):
        self.path = os.path.abspath(path)
        self.backups_dir = backups_dir or os.path.join(os.path.dirname(self.path), "backups")
        self.lock = threading.RLock()
        self.history = deque(maxlen=DEFAULT_SETTINGS["context_window"])
        self.pending_teach = None
        self.debug = False
        self._opener = 0
        self._idx = None
        self._last_low = {}
        self._turn = 0
        if os.path.exists(self.path):
            with open(self.path, encoding="utf-8") as f:
                self.data = json.load(f)
            self._upgrade()
        else:
            self.data = seed_brain()
            self._upgrade()
            self.save()
        self.history = deque(maxlen=int(self.setting("context_window")))

    # ---------- schema, saving, logbook ----------
    def _upgrade(self):
        """Additive upgrade of older files: never renames or deletes keys."""
        d = self.data
        d.setdefault("data_records", []); d.setdefault("qa_memory", []); d.setdefault("logbook", [])
        d.setdefault("synonyms", dict(BASE_SYNONYMS)); d.setdefault("settings", {})
        d.setdefault("learned_synonyms", {})
        for k, v in DEFAULT_SETTINGS.items():
            d["settings"].setdefault(k, v)
        for i, q in enumerate(d["qa_memory"]):
            q.setdefault("variations", []); q.setdefault("answers", []); q.setdefault("times_asked", 0)
            q.setdefault("id", f"qa{i + 1}"); q.setdefault("created_at", now_iso()); q.setdefault("updated_at", q["created_at"])
        for r in d["data_records"]:
            r.setdefault("quantity", 0); r.setdefault("price", 0.0); r.setdefault("notes", ""); r.setdefault("updated_at", now_iso())

    def setting(self, key):
        return self.data.get("settings", {}).get(key, DEFAULT_SETTINGS.get(key))

    def save(self):
        with self.lock:
            if os.path.exists(self.path):
                shutil.copy2(self.path, self.path + ".bak")
            tmp = self.path + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(self.data, f, ensure_ascii=False, indent=1)
                f.flush(); os.fsync(f.fileno())
            os.replace(tmp, self.path)
            self._idx = None

    def log(self, kind, text, **extra):
        entry = {"ts": now_iso(), "kind": kind, "text": str(text)[:500]}
        entry.update({k: v for k, v in extra.items() if v is not None})
        self.data["logbook"].append(entry)
        return entry

    # ---------- normalisation and synonyms ----------
    def _syn_map(self):
        m = dict(self.data.get("synonyms", {}))
        m.update(self.data.get("learned_synonyms", {}))
        return {self._clean(k): self._clean(v) for k, v in m.items() if self._clean(k)}

    @staticmethod
    def _clean(text):
        t = str(text or "").lower().replace("₱", " peso ").replace("’", "'")
        t = re.sub(r"(?<!\d)\.|\.(?!\d)", " ", t)
        t = re.sub(r"[^a-z0-9.\s'\-:=|]", " ", t)
        return re.sub(r"\s+", " ", t).strip()

    def normalize(self, text):
        """Lower-case, clean, then apply base + learned synonyms (longest phrases first)."""
        t = " " + self._clean(text) + " "
        for k, v in sorted(self._syn_map().items(), key=lambda kv: -len(kv[0])):
            t = re.sub(r"(?<![a-z0-9])" + re.escape(k) + r"(?![a-z0-9])", v, t)
        return re.sub(r"\s+", " ", t).strip()

    def tokens(self, text, normalized=False):
        t = text if normalized else self.normalize(text)
        return [w for w in re.findall(r"[a-z0-9]+(?:\.[0-9]+)?", t) if w not in STOP]

    # ---------- data records ----------
    def find_record(self, name):
        n = self.normalize(name)
        for r in self.data["data_records"]:
            if self.normalize(r["name"]) == n:
                return r
        return None

    def items_in(self, text):
        """Records mentioned in a (normalized) text, in the order they appear. Forgives typos."""
        words = text.split()
        ratio = float(self.setting("fuzzy_min_ratio"))
        found = []
        for r in self.data["data_records"]:
            name_toks = [w for w in self.normalize(r["name"]).split() if w not in STOP]
            if not name_toks:
                continue
            hit, pos = 0, None
            for nt in name_toks:
                for i, w in enumerate(words):
                    if w == nt or (len(nt) >= 4 and len(w) >= 3 and difflib.SequenceMatcher(None, w, nt).ratio() >= ratio):
                        hit += 1; pos = i if pos is None else min(pos, i); break
            # all of a short name, or at least two words of a longer one (e.g. "black coffee" for "Black Coffee Sachet")
            need = len(name_toks) if len(name_toks) <= 1 else max(2, math.ceil(len(name_toks) * 0.6))
            if hit >= min(need, len(name_toks)) and pos is not None:
                found.append((pos, -hit, r))
        found.sort(key=lambda x: (x[0], x[1]))
        out, seen = [], set()
        for _, _, r in found:
            if id(r) not in seen:
                seen.add(id(r)); out.append(r)
        return out

    def money(self, v):
        return f"{self.setting('currency')}{float(v or 0):,.2f}"

    def upsert_record(self, name, quantity=None, price=None, notes=None, source="chat"):
        r = self.find_record(name)
        created = r is None
        if created:
            r = {"name": name.strip().title() if name.islower() else name.strip(), "quantity": 0, "price": 0.0, "notes": "", "updated_at": now_iso()}
            self.data["data_records"].append(r)
        if quantity is not None: r["quantity"] = quantity
        if price is not None: r["price"] = price
        if notes is not None: r["notes"] = notes
        r["updated_at"] = now_iso()
        self.log("data", f"{'Added' if created else 'Updated'} {r['name']}: quantity {r['quantity']}, price {self.money(r['price'])}" + (f", notes: {r['notes']}" if r['notes'] else ""), source=source, item=r["name"])
        return r, created

    def low_stock(self):
        lvl = float(self.setting("low_stock_level"))
        return [r for r in self.data["data_records"] if float(r.get("quantity") or 0) <= lvl]

    # ---------- context window ----------
    def remember_turn(self, query, tier, intent, items, topic=None):
        self.history.append({"query": query, "tier": tier, "intent": intent, "items": [r["name"] for r in items], "topic": topic, "ts": now_iso()})

    def context_items(self):
        out = []
        for turn in reversed(self.history):
            for n in turn["items"]:
                if n not in out:
                    out.append(n)
        return out

    def context_summary(self):
        last = self.history[-1] if self.history else None
        return {"items": self.context_items(), "last_intent": last["intent"] if last else None,
                "last_topic": next((t["topic"] for t in reversed(self.history) if t.get("topic")), None),
                "turns": [dict(t) for t in self.history]}

    def resolve_pronouns(self, text):
        """Return records that pronouns or ordinals in `text` point to, from the sliding window."""
        m = PRONOUN_RE.findall(text)
        if not m:
            return []
        recs = []
        for phrase in m:
            word = phrase.replace("the ", "").replace(" one", "")
            if word in ORDINAL:
                # "the first one": from the latest turn that named two or more items
                multi = next((t["items"] for t in reversed(self.history) if len(t["items"]) >= 2), None)
                src = multi or self.context_items()
                if src:
                    try:
                        recs.append(self.find_record(src[ORDINAL[word]]))
                    except IndexError:
                        pass
            elif word in ("both", "them", "those", "these"):
                multi = next((t["items"] for t in reversed(self.history) if len(t["items"]) >= 2), None)
                recs += [self.find_record(n) for n in (multi or [])]
            elif word == "other":
                multi = next((t["items"] for t in reversed(self.history) if len(t["items"]) >= 2), None)
                last = next((t["items"][-1] for t in reversed(self.history) if t["items"]), None)
                if multi and last:
                    recs += [self.find_record(n) for n in multi if n != last][:1]
            else:  # it, that, this
                last = next((t["items"] for t in reversed(self.history) if t["items"]), None)
                if last:
                    recs.append(self.find_record(last[0] if len(last) == 1 else last[-1]))
        out = []
        for r in recs:
            if r is not None and r not in out:
                out.append(r)
        return out

    # ---------- replies ----------
    def opener(self):
        self._opener = (self._opener + 1) % len(OPENERS)
        return OPENERS[self._opener]

    def _low_note(self, exclude):
        """A gentle low-stock reminder, at most once every few turns per item."""
        turn = self._turn
        for r in self.low_stock():
            if r["name"] in exclude:
                continue
            if turn - self._last_low.get(r["name"], -99) > 8:
                self._last_low[r["name"]] = turn
                q = r["quantity"]
                return f" Heads up: {r['name']} is down to {int(q) if float(q).is_integer() else q}."
        return ""

    @staticmethod
    def _num(v):
        v = float(v)
        return int(v) if v.is_integer() else v

    # ---------- Tier 1 ----------
    NUM = r"(\d+(?:\.\d+)?)"

    def _parse_remember(self, body):
        raw = body.strip()
        n = self.normalize(raw)
        qty = price = None
        notes = None
        mn = re.search(r"\bnotes?\s*[:=]?\s*(.+)$", raw, flags=re.I)
        if mn:
            notes = mn.group(1).strip(); raw = raw[:mn.start()]; n = self.normalize(raw)
        m = re.search(r"(?:price|at|peso|rupee)\s*(?:is|of|=|:)?\s*" + self.NUM, n) or re.search(self.NUM + r"\s*(?:peso|rupee)s?\b", n)
        if m:
            price = float(m.group(1)); n = n[:m.start()] + " " + n[m.end():]
        m = re.search(r"(?:quantity|stock)\s*(?:is|of|=|:)?\s*" + self.NUM, n) or re.search(self.NUM + r"\s*(?:pieces?|units?|left|in stock|packs?|bottles?|sachets?)\b", n) or re.search(r"\b" + self.NUM + r"\b", n)
        if m:
            qty = float(m.group(1)); n = n[:m.start()] + " " + n[m.end():]
        if qty is None and price is None:
            return None
        name = re.split(r"\b(?:quantity|stock|price|at|with|has|have)\b|,", self._clean(raw))[0]
        name = re.sub(r"\b\d+(?:\.\d+)?\b\s*(pcs|pieces|units|pesos?|peso|php|rupees?)?", " ", name)
        name = re.sub(r"\s+", " ", name).strip(" -:,")
        if not name:
            return None
        return {"name": name, "quantity": self._num(qty) if qty is not None else None, "price": price, "notes": notes}

    def _tier1(self, text, norm):
        cur = self.setting("currency")
        # --- commands ---
        m = re.match(r"^(?:teach synonym|synonym|alias)\s*[:\-]?\s*(.+?)\s*=\s*(.+)$", text.strip(), flags=re.I)
        if m:
            a, c = m.group(1).strip(), m.group(2).strip()
            self.add_synonym(a, c)
            return {"intent": "teach_synonym", "reply": f"{self.opener()}From now on, “{a}” means “{c}”.", "items": []}
        m = re.match(r"^log\s*[:\-]\s*(.+)$", text.strip(), flags=re.I)
        if m:
            self.log("note", m.group(1).strip())
            return {"intent": "log", "reply": f"{self.opener()}Logged it: “{m.group(1).strip()}”.", "items": []}
        if re.search(r"\b(summar\w*|recap)\b|\bdaily summary\b", norm):
            day = "yesterday" if "yesterday" in norm else (re.search(r"\d{4}-\d{2}-\d{2}", norm).group(0) if re.search(r"\d{4}-\d{2}-\d{2}", norm) else None)
            return {"intent": "summary", "reply": self.summarize_logbook(day), "items": []}
        m = re.match(r"^remember\s*[:\-]?\s*(.+)$", text.strip(), flags=re.I)
        if m:
            body = m.group(1)
            rec = self._parse_remember(body)
            if rec:
                r, created = self.upsert_record(rec["name"], rec["quantity"], rec["price"], rec["notes"])
                return {"intent": "remember", "items": [r], "reply": f"{self.opener()}{'Noted' if created else 'Updated'}: {r['name']}, {self._num(r['quantity'])} in stock at {self.money(r['price'])} each."}
            fm = re.match(r"(.+?)\s+(?:is|are|=)\s+(.+)", body.strip(), flags=re.I)
            if fm:
                subj, val = fm.group(1).strip(), fm.group(2).strip().rstrip(".")
                self.add_qa(f"what is {subj}", [f"{subj[0].upper() + subj[1:]} is {val}."], variations=[subj, f"tell me about {subj}"], source="remember")
                self.log("fact", f"{subj} is {val}")
                return {"intent": "remember_fact", "items": [], "reply": f"{self.opener()}I'll remember that {subj} is {val}."}
            self.log("fact", body.strip())
            return {"intent": "remember_fact", "items": [], "reply": f"{self.opener()}I've written that in the logbook."}
        # items named here, or pointed to with it/that/the first one
        items = self.items_in(norm)
        pron = self.resolve_pronouns(norm)
        # --- update ---
        if re.match(r"^(update|set|change|make)\b", norm):
            targets = items or pron
            if not targets:
                return {"intent": "update", "items": [], "reply": "Which item should I update? Say its name, like “Update instant noodles to 20”."}
            r = targets[0]
            field = "price" if re.search(r"\bprice\b|\bpeso\b|\brupee\b", norm) else "notes" if re.search(r"\bnotes?\b", norm) else "quantity"
            if field == "notes":
                mt = re.search(r"\bnotes?\b\s*(?:to|=|:)?\s*(.+)$", text, flags=re.I)
                new = mt.group(1).strip() if mt else ""
                self.upsert_record(r["name"], notes=new)
                return {"intent": "update", "items": [r], "reply": f"{self.opener()}Notes for {r['name']} updated."}
            nums = re.findall(r"\b" + self.NUM + r"\b", norm.split(" to ")[-1] if " to " in norm else norm)
            if not nums:
                return {"intent": "update", "items": [r], "reply": f"What should {r['name']}'s {field} be? Give me a number."}
            val = float(nums[-1])
            old = r[field]
            self.upsert_record(r["name"], **({"price": val} if field == "price" else {"quantity": self._num(val)}))
            shown = self.money(val) if field == "price" else self._num(val)
            was = self.money(old) if field == "price" else self._num(old)
            return {"intent": "update", "items": [r], "reply": f"Done — {r['name']} {field} is now {shown} (was {was})."}
        # --- list / low stock ---
        if re.search(r"\b(low stock|running low|need(s)? restock|restock)\b", norm):
            low = self.low_stock()
            if not low:
                return {"intent": "low_stock", "items": [], "reply": "Good news: nothing is running low right now."}
            parts = ", ".join(f"{r['name']} ({self._num(r['quantity'])})" for r in low)
            return {"intent": "low_stock", "items": low, "reply": f"{self.opener()}Running low: {parts}."}
        if re.search(r"\b(list|show|what do you have|all items|everything in stock)\b", norm) and re.search(r"\b(items?|stock|products?|have|records?)\b", norm):
            recs = self.data["data_records"]
            if not recs:
                return {"intent": "list", "items": [], "reply": "I don't have any items yet. Try “Remember: instant noodles, 20 pieces, 15 pesos”."}
            body = "; ".join(f"{r['name']}: {self._num(r['quantity'])} at {self.money(r['price'])}" for r in recs)
            return {"intent": "list", "items": [], "reply": f"{self.opener()}Here's everything: {body}."}
        # --- compare ---
        if re.search(r"\b(compare|vs|versus|difference)\b", norm):
            targets = []
            for r in pron + items:
                if r not in targets:
                    targets.append(r)
            if len(targets) < 2:
                ctx = [self.find_record(n) for n in self.context_items()]
                for r in ctx:
                    if r and r not in targets:
                        targets.append(r)
                    if len(targets) >= 2:
                        break
            if len(targets) < 2:
                return {"intent": "compare", "items": targets, "reply": "Which two items should I compare?"}
            a, b = targets[0], targets[1]
            cheaper = a if float(a["price"]) < float(b["price"]) else b if float(b["price"]) < float(a["price"]) else None
            more = a if float(a["quantity"]) > float(b["quantity"]) else b if float(b["quantity"]) > float(a["quantity"]) else None
            line = f"{a['name']}: {self._num(a['quantity'])} left at {self.money(a['price'])}. {b['name']}: {self._num(b['quantity'])} left at {self.money(b['price'])}."
            extra = (f" {cheaper['name']} is cheaper by {self.money(abs(float(a['price']) - float(b['price'])))}." if cheaper else " They cost the same.")
            extra += f" You have more {more['name']}." if more else ""
            return {"intent": "compare", "items": [a, b], "reply": f"{self.opener()}{line}{extra}"}
        # --- item questions (quantity / price / notes), with follow-ups ---
        wants_qty = bool(re.search(r"\b(how many|left|stock|quantity|count|remaining)\b", norm))
        wants_price = bool(re.search(r"\b(how much|price|peso|rupee)\b", norm))
        wants_notes = bool(re.search(r"\b(notes?|details?|tell me about)\b", norm))
        ellipsis = re.match(r"^(and|what about|how about|and what about)\b", norm)
        targets = items or pron
        if ellipsis and items and self.history:
            last_intent = self.history[-1]["intent"] or ""
            wants_qty = wants_qty or last_intent == "item_quantity"
            wants_price = wants_price or last_intent == "item_price"
            wants_notes = wants_notes or last_intent == "item_notes"
        if targets and (wants_qty or wants_price or wants_notes):
            parts = []
            for r in targets[:3]:
                bits = []
                if wants_qty:
                    bits.append(f"{self._num(r['quantity'])} left")
                if wants_price:
                    bits.append(f"{self.money(r['price'])} each")
                if wants_notes:
                    bits.append(f"notes: {r['notes'] or 'none yet'}")
                parts.append(f"{r['name']}: " + ", ".join(bits))
            intent = "item_quantity" if wants_qty and not wants_price else "item_price" if wants_price and not wants_qty else "item_notes" if wants_notes and not (wants_qty or wants_price) else "item_info"
            reply = self.opener() + "; ".join(parts) + "."
            if wants_qty and len(targets) == 1 and float(targets[0]["quantity"]) <= float(self.setting("low_stock_level")):
                reply += " That's running low, so restock soon."
            reply += self._low_note({r["name"] for r in targets})
            return {"intent": intent, "items": targets[:3], "reply": reply}
        if items and not (wants_qty or wants_price or wants_notes) and len(norm.split()) <= len(self.normalize(items[0]["name"]).split()) + 1:
            r = items[0]
            return {"intent": "item_info", "items": [r], "reply": f"{self.opener()}{r['name']}: {self._num(r['quantity'])} left at {self.money(r['price'])} each" + (f" ({r['notes']})" if r["notes"] else "") + "."}
        return None

    # ---------- Tier 2: TF-IDF + difflib ----------
    def _index(self):
        if self._idx is not None:
            return self._idx
        docs = []
        for qi, q in enumerate(self.data["qa_memory"]):
            for text in [q["question"], *q.get("variations", [])]:
                n = self.normalize(text)
                docs.append((qi, n, self.tokens(n, normalized=True)))
        df = Counter()
        for _, _, toks in docs:
            df.update(set(toks))
        N = max(1, len(docs))
        idf = {w: math.log((1 + N) / (1 + c)) + 1 for w, c in df.items()}
        vecs = []
        for qi, n, toks in docs:
            tf = Counter(toks)
            v = {w: (c / max(1, len(toks))) * idf[w] for w, c in tf.items()}
            vecs.append((qi, n, v, math.sqrt(sum(x * x for x in v.values())) or 1.0))
        self._idx = {"vecs": vecs, "idf": idf, "vocab": list(idf)}
        return self._idx

    def match_qa(self, text):
        """Best qa_memory entry for a question: (index, score, matched_text). Score 0..1."""
        idx = self._index()
        if not idx["vecs"]:
            return None, 0.0, ""
        norm = self.normalize(text)
        toks = self.tokens(norm, normalized=True)
        ratio = float(self.setting("fuzzy_min_ratio"))
        mapped = []
        for w in toks:  # typo mapping onto known words
            if w in idx["idf"] or len(w) < 3:
                mapped.append(w); continue
            best = difflib.get_close_matches(w, idx["vocab"], n=1, cutoff=ratio if len(w) >= 4 else min(ratio, 0.8))
            mapped.append(best[0] if best else w)
        tf = Counter(mapped)
        qv = {w: (c / max(1, len(mapped))) * idx["idf"].get(w, 0.0) for w, c in tf.items()}
        qn = math.sqrt(sum(x * x for x in qv.values())) or 1.0
        best = (None, 0.0, "")
        for qi, n, v, vn in idx["vecs"]:
            cos = sum(qv.get(w, 0.0) * x for w, x in v.items()) / (qn * vn)
            seq = difflib.SequenceMatcher(None, " ".join(mapped), " ".join(self.tokens(n, normalized=True))).ratio()
            score = 0.0 if cos <= 0 else max(cos, 0.75 * cos + 0.25 * seq)  # no shared real word → no match
            if score > best[1]:
                best = (qi, score, n)
        return best

    def _tier2(self, text):
        qi, score, matched = self.match_qa(text)
        if qi is None or score < float(self.setting("similarity_threshold")):
            return None, score
        q = self.data["qa_memory"][qi]
        q["times_asked"] = int(q.get("times_asked", 0)) + 1
        learned = False
        lo, hi = float(self.setting("variation_learn_min")), float(self.setting("variation_learn_max"))
        clean = text.strip()
        if lo <= score < hi and self.normalize(clean) not in {self.normalize(v) for v in [q["question"], *q["variations"]]}:
            q["variations"].append(clean); q["updated_at"] = now_iso(); learned = True
            self.log("learn", f"New way to ask “{q['question']}”: “{clean}”", score=round(score, 3))
            self._idx = None
        answers = q.get("answers") or ["I know this one, but I don't have an answer saved yet."]
        ans = answers[q["times_asked"] % len(answers)]
        return {"intent": "qa", "items": [], "reply": self.opener() + ans, "topic": q["question"], "learned_variation": learned}, score

    # ---------- Tier 3: teach-back ----------
    def add_qa(self, question, answers, variations=None, source="teach"):
        q = {"id": f"qa{len(self.data['qa_memory']) + 1}", "question": question.strip(), "variations": [v for v in (variations or []) if v.strip()],
             "answers": [a for a in answers if a.strip()], "times_asked": 0, "created_at": now_iso(), "updated_at": now_iso()}
        self.data["qa_memory"].append(q)
        self._idx = None
        self.log("learn", f"Learned new Q&A: “{q['question']}”", source=source)
        return q

    def teach(self, answer, query=None):
        """Save the user's answer for the pending (or given) question. Merges into a close existing entry, learns synonyms."""
        with self.lock:
            query = (query or self.pending_teach or "").strip()
            answer = (answer or "").strip()
            if not query or not answer:
                return {"reply": "Nothing to learn yet.", "merged": False}
            qi, score, matched = self.match_qa(query)
            merged, synonym = False, None
            if qi is not None and score >= 0.40:
                q = self.data["qa_memory"][qi]
                same_meaning = score >= float(self.setting("merge_similarity")) or any(
                    difflib.SequenceMatcher(None, self.normalize(answer), self.normalize(a)).ratio() >= 0.6 for a in q["answers"])
                if same_meaning:
                    if self.normalize(query) not in {self.normalize(v) for v in [q["question"], *q["variations"]]}:
                        q["variations"].append(query)
                    if self.normalize(answer) not in {self.normalize(a) for a in q["answers"]}:
                        q["answers"].append(answer)
                    q["updated_at"] = now_iso(); merged = True
                    self.log("learn", f"Merged “{query}” into “{q['question']}”", score=round(score, 3))
                    synonym = self._learn_synonym_from(query, matched)
            if not merged:
                self.add_qa(query, [answer])
            self.pending_teach = None
            self._idx = None
            self.save()
            tail = f" I also learned that “{synonym[0]}” means “{synonym[1]}”." if synonym else ""
            return {"reply": f"Thanks! I'll remember that.{tail}", "merged": merged, "synonym": synonym}

    def _learn_synonym_from(self, new_q, old_norm):
        """If two questions differ by exactly one word each, the words are taken as synonyms."""
        a = self.tokens(new_q); b = self.tokens(old_norm, normalized=True)
        da, db = [w for w in a if w not in b], [w for w in b if w not in a]
        if len(da) == 1 and len(db) == 1 and da[0] != db[0] and not da[0].isdigit() and not db[0].isdigit():
            self.add_synonym(da[0], db[0], save=False, source="teach-back")
            return (da[0], db[0])
        return None

    # ---------- the main entry point ----------
    def respond(self, message):
        """Answer one message. Returns {reply, tier, score, intent, items, needs_teach, context, ...}."""
        with self.lock:
            text = (message or "").strip()
            if not text:
                return {"reply": "Say something and I'll do my best.", "tier": 0, "score": 0.0, "intent": None, "items": [], "needs_teach": False, "context": self.context_summary()}
            norm = self.normalize(text)
            self._turn += 1
            uentry = self.log("user", text)
            score = 0.0
            res = self._tier1(text, norm)
            tier = 1 if res else None
            if not res:
                res, score = self._tier2(text)
                tier = 2 if res else None
            if not res:
                fb = neural_fallback(text, self.context_summary())
                if fb:
                    res, tier = {"intent": "neural", "items": [], "reply": str(fb)}, 4
                    self.log("fallback", "Neural fallback answered (not saved).")
            needs_teach = False
            if not res:
                tier = 3; needs_teach = True; self.pending_teach = text
                self.log("fallback", f"Not sure how to answer: “{text}” (best score {score:.2f})", score=round(score, 3))
                res = {"intent": "teach", "items": [], "reply": "Hmm, I'm not sure about that one yet. How should I answer it? Teach me and I'll remember."}
            uentry.update({"tier": tier, "intent": res.get("intent"), "topic": res.get("topic") or (res["items"][0]["name"] if res.get("items") else None)})
            self.remember_turn(text, tier, res.get("intent"), res.get("items", []), res.get("topic") or (res["items"][0]["name"] if res.get("items") else None))
            self.save()
            out = {"reply": res["reply"], "tier": tier, "score": round(score, 3), "intent": res.get("intent"), "items": [r["name"] for r in res.get("items", [])],
                   "needs_teach": needs_teach, "learned_variation": res.get("learned_variation", False), "context": self.context_summary()}
            return out

    def debug_line(self, out):
        c = out["context"]
        return (f"[debug] tier={out['tier']} score={out['score']:.2f} intent={out['intent']} items={out['items']} "
                f"last_topic={c['last_topic']} context_items={c['items']}")

    # ---------- CSV import / export ----------
    def import_data_csv(self, csv_text):
        with self.lock:
            self.create_snapshot("before-data-import", save_bak=True)
            report = {"inserted": 0, "updated": 0, "skipped": []}
            reader = csv.DictReader(io.StringIO(csv_text.lstrip("﻿")))
            fields = [f.strip().lower() for f in (reader.fieldnames or [])]
            if "name" not in fields:
                report["skipped"].append({"line": 1, "reason": "missing 'name' column (expected name,quantity,price,notes)"})
                return report
            for i, row in enumerate(reader, start=2):
                row = {(k or "").strip().lower(): (v or "").strip() for k, v in row.items()}
                name = row.get("name", "")
                if not name:
                    report["skipped"].append({"line": i, "reason": "empty name"}); continue
                try:
                    qty = self._num(float(row["quantity"])) if row.get("quantity") else None
                    price = float(row["price"].replace(",", "")) if row.get("price") else None
                    if (qty is not None and qty < 0) or (price is not None and price < 0):
                        raise ValueError("negative number")
                except (ValueError, KeyError) as e:
                    report["skipped"].append({"line": i, "reason": f"bad number ({e})"}); continue
                _, created = self.upsert_record(name, qty, price, row.get("notes") if "notes" in row else None, source="csv")
                report["inserted" if created else "updated"] += 1
            self.log("import", f"Data CSV: {report['inserted']} added, {report['updated']} updated, {len(report['skipped'])} skipped")
            self.save()
            return report

    def import_qa_csv(self, csv_text):
        with self.lock:
            self.create_snapshot("before-qa-import", save_bak=True)
            report = {"inserted": 0, "merged": 0, "skipped": []}
            reader = csv.DictReader(io.StringIO(csv_text.lstrip("﻿")))
            fields = [f.strip().lower() for f in (reader.fieldnames or [])]
            if "question" not in fields or "answer" not in fields:
                report["skipped"].append({"line": 1, "reason": "missing columns (expected question,answer,variations)"})
                return report
            for i, row in enumerate(reader, start=2):
                row = {(k or "").strip().lower(): (v or "").strip() for k, v in row.items()}
                q, a = row.get("question", ""), row.get("answer", "")
                if not q or not a:
                    report["skipped"].append({"line": i, "reason": "empty question or answer"}); continue
                variations = [v.strip() for v in row.get("variations", "").split("|") if v.strip()]
                qi, score, _ = self.match_qa(q)
                if qi is not None and score >= float(self.setting("merge_similarity")):
                    e = self.data["qa_memory"][qi]
                    for v in [q, *variations]:
                        if self.normalize(v) not in {self.normalize(x) for x in [e["question"], *e["variations"]]}:
                            e["variations"].append(v)
                    if self.normalize(a) not in {self.normalize(x) for x in e["answers"]}:
                        e["answers"].append(a)
                    e["updated_at"] = now_iso(); report["merged"] += 1
                else:
                    self.add_qa(q, [a], variations, source="csv"); report["inserted"] += 1
                self._idx = None
            self.log("import", f"Q&A CSV: {report['inserted']} added, {report['merged']} merged, {len(report['skipped'])} skipped")
            self.save()
            return report

    def export_csv(self, kind):
        buf = io.StringIO(); w = csv.writer(buf)
        if kind == "data":
            w.writerow(["name", "quantity", "price", "notes", "updated_at"])
            for r in self.data["data_records"]:
                w.writerow([r["name"], r["quantity"], r["price"], r["notes"], r["updated_at"]])
        elif kind == "qa":
            w.writerow(["question", "answer", "variations", "times_asked"])
            for q in self.data["qa_memory"]:
                w.writerow([q["question"], " | ".join(q["answers"]), "|".join(q["variations"]), q["times_asked"]])
        elif kind == "logbook":
            w.writerow(["ts", "kind", "text", "tier", "intent", "topic"])
            for e in self.data["logbook"]:
                w.writerow([e.get("ts"), e.get("kind"), e.get("text"), e.get("tier", ""), e.get("intent", ""), e.get("topic", "")])
        else:
            raise ValueError("kind must be data, qa or logbook")
        return buf.getvalue()

    @staticmethod
    def csv_template(kind):
        if kind == "data":
            return "name,quantity,price,notes\nInstant Noodles,24,15,chicken flavour\nBottled Water 500ml,48,15,\n"
        if kind == "qa":
            return "question,answer,variations\nWhat time do you open?,We open at 6am every day.,when do you open|opening hours|anong oras kayo bukas\n"
        raise ValueError("kind must be data or qa")

    # ---------- daily summary ----------
    def summarize_logbook(self, date_str=None):
        today = dt.date.today()
        if date_str in (None, "", "today"):
            day = today
        elif date_str == "yesterday":
            day = today - dt.timedelta(days=1)
        else:
            try:
                day = dt.date.fromisoformat(date_str)
            except ValueError:
                return f"I couldn't read the date “{date_str}”. Use YYYY-MM-DD, today or yesterday."
        key = day.isoformat()
        entries = [e for e in self.data["logbook"] if str(e.get("ts", "")).startswith(key)]
        label = "today" if day == today else "yesterday" if day == today - dt.timedelta(days=1) else day.strftime("%b %d, %Y")
        if not entries:
            return f"Nothing was logged {label if label in ('today', 'yesterday') else 'on ' + label}."
        kinds = Counter(e.get("kind") for e in entries)
        user = [e for e in entries if e.get("kind") == "user"]
        topics = Counter(e.get("topic") for e in user if e.get("topic"))
        notes = [e["text"] for e in entries if e.get("kind") == "note"]
        unsure = sum(1 for e in entries if e.get("kind") == "fallback")
        parts = [f"Here's {label}'s recap:" if label in ("today", "yesterday") else f"Here's the recap for {label}:"]
        parts.append(f"you asked {len(user)} question{'s' if len(user) != 1 else ''}")
        if kinds.get("learn"):
            parts.append(f"I learned {kinds['learn']} new thing{'s' if kinds['learn'] != 1 else ''}")
        if kinds.get("data"):
            parts.append(f"{kinds['data']} item update{'s' if kinds['data'] != 1 else ''} were saved")
        if unsure:
            parts.append(f"{unsure} question{'s' if unsure != 1 else ''} I wasn't sure about")
        text = parts[0] + " " + ", ".join(parts[1:]) + "."
        if topics:
            text += " Most asked about: " + ", ".join(f"{t} ({c})" for t, c in topics.most_common(3)) + "."
        if notes:
            text += " Your notes: " + "; ".join(notes[-3:]) + "."
        low = self.low_stock()
        if low:
            text += " Still low on: " + ", ".join(r["name"] for r in low[:3]) + "."
        self.log("summary", f"Summary for {key}")
        self.save()
        return text

    # ---------- synonyms ----------
    def add_synonym(self, alias, canonical, save=True, source="chat"):
        a, c = self._clean(alias), self._clean(canonical)
        if not a or not c or a == c:
            raise ValueError("Give two different words, like: qty = quantity")
        self.data["learned_synonyms"][a] = c
        self._idx = None
        self.log("synonym", f"Learned synonym: {a} = {c}", source=source)
        if save:
            self.save()
        return a, c

    def remove_synonym(self, alias):
        a = self._clean(alias)
        if a in self.data["learned_synonyms"]:
            c = self.data["learned_synonyms"].pop(a)
            self._idx = None
            self.log("synonym", f"Removed synonym: {a} = {c}")
            self.save()
            return True
        return False

    # ---------- tuning ----------
    def tune(self, **values):
        with self.lock:
            new = dict(self.data["settings"])
            for k, v in values.items():
                if k not in TUNABLE:
                    raise ValueError(f"{k} is not tunable. Choose from: {', '.join(TUNABLE)}")
                v = float(v)
                if not 0.0 <= v <= 1.0:
                    raise ValueError(f"{k} must be between 0 and 1")
                new[k] = round(v, 3)
            if new["variation_learn_min"] >= new["variation_learn_max"]:
                raise ValueError("variation_learn_min must be lower than variation_learn_max")
            self.create_snapshot("before-tune")
            changes = {k: (self.data["settings"].get(k), new[k]) for k in values}
            self.data["settings"] = new
            self._idx = None
            self.log("tune", "Matcher tuned: " + ", ".join(f"{k} {a} → {b}" for k, (a, b) in changes.items()))
            self.save()
            return {k: new[k] for k in TUNABLE}

    # ---------- snapshots ----------
    def list_snapshots(self):
        if not os.path.isdir(self.backups_dir):
            return []
        return sorted((f for f in os.listdir(self.backups_dir) if f.startswith("brain_") and f.endswith(".json")), reverse=True)

    def create_snapshot(self, reason="manual", save_bak=False):
        with self.lock:
            os.makedirs(self.backups_dir, exist_ok=True)
            if save_bak and os.path.exists(self.path):
                shutil.copy2(self.path, self.path + ".bak")
            safe = re.sub(r"[^a-z0-9\-]+", "-", reason.lower()).strip("-")[:30] or "manual"
            name = f"brain_{dt.datetime.now().strftime('%Y%m%d_%H%M%S_%f')}_{safe}.json"
            with open(os.path.join(self.backups_dir, name), "w", encoding="utf-8") as f:
                json.dump(self.data, f, ensure_ascii=False, indent=1)
            for old in self.list_snapshots()[int(self.setting("max_snapshots")):]:
                os.remove(os.path.join(self.backups_dir, old))
            self.log("backup", f"Snapshot saved: {name}", reason=reason)
            self.save()
            return name

    def restore_snapshot(self, filename):
        with self.lock:
            base = os.path.basename(filename)
            path = os.path.join(self.backups_dir, base)
            if base != filename or not base.startswith("brain_") or not os.path.isfile(path):
                raise FileNotFoundError(f"No snapshot named {filename}")
            with open(path, encoding="utf-8") as f:
                restored = json.load(f)
            if not all(k in restored for k in LOCKED_KEYS):
                raise ValueError("That file is not a valid brain snapshot")
            self.create_snapshot("before-restore")
            self.data = restored
            self._upgrade()
            self._idx = None
            self.history.clear()
            self.log("restore", f"Restored snapshot {base}")
            self.save()
            return base

    # ---------- state for the web app ----------
    def state(self):
        with self.lock:
            return {"data_records": copy.deepcopy(self.data["data_records"]),
                    "qa_memory": [{k: q.get(k) for k in ("id", "question", "variations", "answers", "times_asked")} for q in self.data["qa_memory"]],
                    "logbook": self.data["logbook"][-80:], "learned_synonyms": dict(self.data["learned_synonyms"]),
                    "synonyms": dict(self.data["synonyms"]), "settings": {k: self.setting(k) for k in TUNABLE},
                    "snapshots": self.list_snapshots(), "context": self.context_summary(), "low_stock": [r["name"] for r in self.low_stock()],
                    "pending_teach": self.pending_teach}


def seed_brain():
    t = now_iso()
    recs = [("Black Coffee Sachet", 48, 8.0, "fast seller in the morning"), ("White Coffee Sachet", 30, 9.0, ""),
            ("Instant Noodles", 4, 15.0, "chicken flavour"), ("Bottled Water 500ml", 24, 15.0, "keep 12 in the fridge"),
            ("Laundry Powder 66g", 12, 10.0, "")]
    qa = [
        ("What time do you open?", ["We're open from 6am to 10pm every day.", "Our hours are 6am to 10pm, every day of the week."],
         ["when do you open", "opening hours", "what are your hours", "anong oras kayo bukas", "are you open now"]),
        ("Do you deliver?", ["Yes, we deliver free within 1 km. Just send us your list!", "We do — free delivery within 1 km."],
         ["can you deliver", "is there delivery", "do you have delivery", "nagdedeliver ba kayo", "can you send it to my house"]),
        ("How can I pay?", ["Cash or e-wallet, whichever is easier for you.", "We take cash and e-wallet payments."],
         ["payment methods", "do you accept e-wallet", "can i pay by phone", "paano magbayad", "cash only ba"]),
        ("Can I buy on credit?", ["For regular customers, yes, up to a small limit, paid on payday.", "Regulars can take a little on credit and pay on payday."],
         ["can i pay later", "pwede pautang", "can i owe you", "credit available", "udhaar milega"]),
        ("Where are you located?", ["We're on Purok 3, beside the barangay hall.", "Find us on Purok 3, right next to the barangay hall."],
         ["where is your store", "what is your address", "saan kayo", "how do i get there", "location please"]),
    ]
    return {
        "data_records": [{"name": n, "quantity": q, "price": p, "notes": no, "updated_at": t} for n, q, p, no in recs],
        "qa_memory": [{"id": f"qa{i + 1}", "question": q, "variations": v, "answers": a, "times_asked": 0, "created_at": t, "updated_at": t} for i, (q, a, v) in enumerate(qa)],
        "logbook": [{"ts": t, "kind": "system", "text": "Brain created with 5 sample items and 5 sample Q&As."}],
        "synonyms": dict(BASE_SYNONYMS),
        "settings": dict(DEFAULT_SETTINGS),
        "learned_synonyms": {},
    }
