/* KELSON Subject engine — browser edition of kelson_brain/subject/engine.py (same rules, same smart_kb.json).
 * Offline, no libraries. Policy → follow-up (5-turn context) → "Subject:" lock (+0.40) → TF-IDF + trigram match
 * (answer at ≥ 0.72) → otherwise ask back "Did you mean…?" with keywords. 10 answers rotate without repeating.
 * Usage: const se = SubjectEngine.create({ kb, key: "kelson-subject" }); const r = se.ask("Subject: utang — set a limit?");
 *        r = { kind: "answer"|"followup"|"combined"|"clarify"|"policy", text, subject, topicId, confidence, variant, suggestions }
 */
(function (root) {
  "use strict";
  const THRESHOLD = 0.72, BOOST = 0.4, TURNS = 5;
  const SUBJECT_RE = /\bsubject\b\s*[:\-–—]?\s*([^—–?\n]+?)\s*(?:[—–]|\s-\s|\?|\n|$)([\s\S]*)/i;
  const FOLLOW_RE = /^\s*(explain (that|it) simpler|simpler|in short|another way|say it another way|give me another way( to say it)?|again|one more|more|ulit|isa pa|ibang paraan|paki-?ulit|ano pa|lagi|explain more|what do you mean)\b/i;
  const COMBINE_RE = /\bcombine (it |this )?with (the )?previous( topic)?\b|\bpagsamahin\b/i;
  const WEATHER_RE = /\b(weather|forecast|panahon bukas|ulan bukas|rain tomorrow|temperature|pagasa|bagyo ngayon|typhoon (update|signal|track))\b/i;
  const COMPETITOR_RE = /\b(compare|vs\.?|versus|better than|mas maganda|kumpara)\b.*\b(app|pos|system|loyverse|utak|storehub|growsari|packworks|tindapay|shopee|lazada)\b|\b(loyverse|utak pos|storehub|growsari|packworks|tindapay)\b/i;
  const ALIAS = { u: "you", ur: "your", pls: "please", pano: "paano", panu: "paano", mgkano: "magkano", pde: "pwede", pwd: "pwede", wla: "wala", bkt: "bakit", ung: "yung",
    ilagay: "add", dagdag: "add", magdagdag: "add", benta: "sale", sales: "sale", sell: "sale", selling: "sale", magbenta: "sale", paninda: "product", produkto: "product",
    products: "product", items: "product", item: "product", resibo: "receipt", receipts: "receipt", kasbon: "utang", pautang: "utang", credit: "utang", tubo: "profit",
    kita: "profit", puhunan: "capital", presyo: "price", prices: "price", magkano: "price", expiry: "expired", expiration: "expired", expire: "expired", expiring: "expired",
    paubos: "restock", ubos: "restock", ibalik: "return", sukli: "change", bilang: "count", bilangin: "count", imbentaryo: "inventory" };
  const STOP = new Set("a an the to of in on for and or is are am be i me my we our you your it this that do does how what whats can could should would please just ba po ko mo ng sa ang na yung naman lang ako ka si kay ni sila ito iyan with at by from as so want need help".split(" "));
  const SUBJECT_ALIASES = { tindahan: "sari-sari store", "sari sari": "sari-sari store", sarisari: "sari-sari store", puhunan: "sari-sari store", suki: "sari-sari store",
    start: "getting started", setup: "getting started", "set up": "getting started", account: "getting started", install: "getting started", simula: "getting started",
    product: "products", item: "products", paninda: "products", barcode: "products", stock: "inventory", stocks: "inventory", delivery: "inventory", supplier: "inventory", bilang: "inventory",
    sell: "selling", sale: "selling", sales: "selling", benta: "selling", gcash: "selling", sukli: "selling", credit: "utang", pautang: "utang", kasbon: "utang", listahan: "utang",
    receipt: "receipts", resibo: "receipts", report: "reports", csv: "reports", profit: "reports", tubo: "reports", dashboard: "reports", sync: "offline", internet: "offline",
    "walang internet": "offline", cash: "cashflow", pera: "cashflow", pricing: "cashflow", markup: "cashflow", patong: "cashflow", privacy: "security", password: "security",
    pin: "security", roles: "security", admin: "security" };

  const fold = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\u20b1 ]+/g, " ").replace(/\s+/g, " ").trim();
  const words = (t) => fold(t).split(" ").map((w) => ALIAS[w] || w).filter((w) => w && !STOP.has(w));
  function feats(t) { const f = new Map(), add = (k) => f.set(k, (f.get(k) || 0) + 1); for (const w of words(t)) { add("w:" + w); if (w.length > 5) add("s:" + w.slice(0, 5)); } return f; }
  function tri(t) { const s = " " + words(t).join(" ") + " ", o = new Set(); for (let i = 0; i + 3 <= s.length; i++) o.add(s.slice(i, i + 3)); return o; }
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };

  function create(opts) {
    const kb = opts.kb, key = opts.key || "kelson-subject", rnd = opts.random || Math.random;
    const byId = new Map(kb.topics.map((t) => [t.topic_id, t]));
    const subjects = [...new Set(kb.topics.map((t) => t.subject))].sort();
    const mem = store.get(key, null) || { history: {}, turns: [] };
    const save = () => store.set(key, mem);
    // index
    const rows = [], df = new Map();
    for (const t of kb.topics) for (const q of t.questions_10) {
      const m = q.match(SUBJECT_RE), body = m ? (m[2] || m[1]) : q, f = feats(body);
      rows.push({ id: t.topic_id, subject: t.subject, q, f, tri: tri(body) }); for (const k of f.keys()) df.set(k, (df.get(k) || 0) + 1);
    }
    const N = Math.max(1, rows.length), idf = (k) => (df.has(k) ? Math.log((1 + N) / (1 + df.get(k))) + 1 : 1);
    const vec = (f) => { const v = new Map(); let s = 0; for (const [k, c] of f) { const x = (1 + Math.log(c)) * idf(k); v.set(k, x); s += x * x; } return { v, n: Math.sqrt(s) || 1 }; };
    for (const r of rows) r.vec = vec(r.f);

    function normSubject(p) {
      p = fold(p); if (!p) return null;
      for (const s of subjects) if (fold(s) === p || p.includes(fold(s)) || fold(s).includes(p)) return s;
      if (SUBJECT_ALIASES[p]) return SUBJECT_ALIASES[p];
      for (const [a, s] of Object.entries(SUBJECT_ALIASES)) if (new RegExp(`\\b${a}\\b`).test(p)) return s;
      return null;
    }
    function extract(text) { const m = String(text || "").match(SUBJECT_RE); if (!m) return [null, text]; return [normSubject(m[1]), (m[2] || "").trim() || m[1]]; }
    function match(text, subject, k = 3) {
      const qv = vec(feats(text)), qt = tri(text), best = new Map();
      for (const r of rows) {
        if (subject && r.subject !== subject) continue;
        let dot = 0; for (const [f, w] of qv.v) dot += w * (r.vec.v.get(f) || 0);
        const cos = qv.v.size ? dot / (qv.n * r.vec.n) : 0;
        let inter = 0; for (const g of qt) if (r.tri.has(g)) inter++;
        const jac = qt.size && r.tri.size ? inter / (qt.size + r.tri.size - inter) : 0;
        let s = 0.65 * cos + 0.35 * jac; if (subject) s += BOOST;
        if (!best.has(r.id) || s > best.get(r.id).s) best.set(r.id, { s, q: r.q });
      }
      return [...best].map(([id, x]) => ({ score: x.s, id, q: x.q })).sort((a, b) => b.score - a.score).slice(0, k);
    }
    function pick(user, id) {
      const t = byId.get(id), k = user + "|" + id; let used = mem.history[k] || [];
      let free = t.answers_10.map((_, i) => i).filter((i) => !used.includes(i)); if (!free.length) { used = []; free = t.answers_10.map((_, i) => i); }
      const i = free[Math.floor(rnd() * free.length)]; mem.history[k] = used.concat(i); return [i, t.answers_10[i]];
    }
    function policy(text) {
      if (COMPETITOR_RE.test(text)) return "I only talk about KELSON and your store, so I don't compare it with other apps. Tell me what you want to do and I'll show you how it works here.";
      if (WEATHER_RE.test(text) && !/\b(prepare|before|stock|tinda|paninda|ready|handa)\b/i.test(text)) return "I can't check the weather, but I can help your store get ready: say \"what to stock before a typhoon\" or ask about your sales and stock.";
      return null;
    }
    function suggest(raw, ranked) {
      const s = ranked.filter((x) => x.score >= 0.15).slice(0, 3).map((x) => { const t = byId.get(x.id); return { topicId: x.id, title: t.title, subject: t.subject, ask: t.questions_10[0], score: +x.score.toFixed(3) }; });
      const ws = new Set(words(raw)), buckets = subjects.filter((b) => words(b).some((w) => ws.has(w)));
      for (const [a, b] of Object.entries(SUBJECT_ALIASES)) if (words(a).some((w) => ws.has(w)) && !buckets.includes(b)) buckets.push(b);
      for (const x of s) if (!buckets.includes(x.subject)) buckets.push(x.subject);
      return { list: s, keywords: buckets.slice(0, 3).map((b) => "Subject: " + b) };
    }
    function ask(text, user = "owner") {
      const t0 = performance.now(), raw = String(text || "").trim(), last = mem.turns[mem.turns.length - 1];
      let out = { kind: "", text: "", subject: null, topicId: null, confidence: 0, variant: null, suggestions: [], keywords: [], inferredSubject: false };
      const blocked = policy(raw), [subj, body] = extract(raw);
      if (!raw) out = { ...out, kind: "clarify", text: "What would you like to know? Start with \"Subject:\" and a topic, like Subject: utang." };
      else if (blocked) out = { ...out, kind: "policy", text: blocked };
      else if (COMBINE_RE.test(raw) && mem.turns.length >= 2) {
        const a = mem.turns[mem.turns.length - 1].topicId, b = mem.turns[mem.turns.length - 2].topicId;
        if (a && b && a !== b) { const ta = byId.get(a), tb = byId.get(b); out = { ...out, kind: "combined", topicId: a, subject: ta.subject, confidence: 1, text: `Putting both together: ${tb.core_truth} And at the same time, ${ta.core_truth[0].toLowerCase() + ta.core_truth.slice(1)}` }; }
      } else if (FOLLOW_RE.test(raw) && last && last.topicId && byId.has(last.topicId) && fold(raw).split(" ").length <= 8) {
        const id = last.topicId, simple = /simpl|short|maikli/i.test(raw), [v, ans] = pick(user, id);
        out = { ...out, kind: "followup", topicId: id, subject: byId.get(id).subject, confidence: 1, variant: simple ? 9 : v + 1, text: simple ? byId.get(id).answers_10[8] : ans };
      }
      if (!out.kind) {
        const ranked = subj ? match(body, subj) : match(raw), top = ranked[0] || { score: 0 };
        const close = ranked[1] && ranked[1].score >= top.score - 0.03 && !subj;
        const vague = words(subj ? body : raw).length <= 1 && top.score < 0.9, score = Math.min(1, top.score);
        if (top.id && score >= THRESHOLD && !close && !vague) { const [v, ans] = pick(user, top.id); out = { ...out, kind: "answer", topicId: top.id, subject: byId.get(top.id).subject, confidence: +score.toFixed(3), variant: v + 1, text: ans, inferredSubject: !subj }; }
        else {
          const sg = suggest(raw, ranked);
          out = { ...out, kind: "clarify", confidence: +score.toFixed(3), subject: subj, suggestions: sg.list, keywords: sg.keywords,
            text: sg.list.length ? "I want to get this right. Did you mean one of these?" : `I'm not sure what you're asking yet. Can you add a keyword, like ${(subj ? [subj] : ["utang", "inventory", "selling"]).map((s) => "Subject: " + s).join(", ")}?` };
        }
      }
      if (out.topicId) { mem.turns.push({ q: raw.slice(0, 200), subject: out.subject, topicId: out.topicId, at: new Date().toISOString() }); mem.turns = mem.turns.slice(-TURNS); }
      save(); out.ms = Math.round((performance.now() - t0) * 100) / 100; return out;
    }
    return { ask, match, extract, policy, subjects: () => subjects.slice(), topic: (id) => byId.get(id), reset() { mem.history = {}; mem.turns = []; save(); } };
  }
  root.SubjectEngine = { create, version: 1 };
})(typeof window !== "undefined" ? window : globalThis);
