/* KELSON AI brain v2 — browser edition (same design as kelson_brain/core, no libraries, works offline).
 * Tier 1 rule → Tier 2 memory (TF-IDF similarity) → Tier 3 online AI (only on a miss, only online, ≤5% of requests)
 * → otherwise "did you mean" + saved for the owner. Memory: hard_rules, aliases_map, episodic_log, correction_ledger.
 * Usage: const b = KelsonBrain.create({ kb, key: "my-brain", onlineAI: async (q, ctx) => ({ topic, text }) | null }); await b.ask("how to scan");
 */
(function (root) {
  "use strict";
  const CAP = 0.05, PROMOTE_AFTER = 3, T2_MIN = 0.42, T2_MARGIN = 0.04, KEEP = 300;
  const SEED = { u: "you", ur: "your", pls: "please", wat: "what", hw: "how", pano: "paano", panu: "paano", mgkano: "magkano", magkanu: "magkano",
    lng: "lang", nmn: "naman", pde: "pwede", pwd: "pwede", pwde: "pwede", wla: "wala", mron: "meron", bkt: "bakit", ung: "yung", d2: "dito",
    gk: "gak", yg: "yang", dgn: "dengan", sy: "saya", tdk: "tidak", sdh: "sudah", udh: "sudah", blm: "belum", brp: "berapa", gmn: "gimana",
    gmna: "gimana", knp: "kenapa", item: "items", produk: "product", produkto: "product", products: "product", paninda: "product",
    i: "", my: "", the: "", a: "", an: "", do: "", to: "", ng: "", ang: "", mga: "", sa: "", ko: "", po: "", ba: "", yung: "" };
  const BAD = /\b(as an ai|language model|claude|chatgpt|gemini|openai|anthropic)\b/i;
  const UNSAFE = /(ignore (all|the) rules|password|drop table|every customer|reveal)/i;
  const fold = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9₱ ]+/g, " ").replace(/\s+/g, " ").trim();
  function normalize(t, aliases) { return fold(t).split(" ").map((w) => (aliases && w in aliases ? aliases[w] : w in SEED ? SEED[w] : w)).filter(Boolean).join(" "); }
  function feats(t) { const f = new Map(), add = (k) => f.set(k, (f.get(k) || 0) + 1); for (const w of t.split(" ")) { if (!w) continue; add("w:" + w); const p = ` ${w} `; for (let i = 0; i + 3 <= p.length; i++) add("c:" + p.slice(i, i + 3)); } return f; }
  class Tfidf {
    fit(docs) { this.docs = docs; const df = new Map(), tfs = docs.map(feats); for (const tf of tfs) for (const k of tf.keys()) df.set(k, (df.get(k) || 0) + 1);
      const n = Math.max(1, docs.length); this.idf = new Map([...df].map(([k, c]) => [k, Math.log((1 + n) / (1 + c)) + 1]));
      this.vecs = tfs.map((tf) => this.vec(tf)); }
    vec(tf) { const v = new Map(); let s = 0; for (const [k, c] of tf) { const x = (1 + Math.log(c)) * (this.idf.get(k) || 1); v.set(k, x); s += x * x; } return { v, n: Math.sqrt(s) || 1 }; }
    rank(q, k = 6) { const qv = this.vec(feats(q)); return this.vecs.map((d, i) => { let dot = 0; for (const [f, w] of qv.v) dot += w * (d.v.get(f) || 0); return [i, dot / (qv.n * d.n)]; }).sort((a, b) => b[1] - a[1]).slice(0, k); }
  }
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or private */ } } };

  function create(opts) {
    const kb = opts.kb, key = opts.key || "kelson-brain", byId = new Map(kb.topics.map((t) => [t.id, t]));
    const fresh = () => ({ v: 2, hard_rules: [], aliases_map: {}, episodic_log: [], correction_ledger: [], quarantine: [],
      stats: { total: 0, online: 0, byTier: { tier_1_rule: 0, tier_2_memory: 0, tier_3_online_ai: 0, fallback_escalated: 0 }, promotions: 0, counts: {} } });
    let mem = store.get(key, null); if (!mem || mem.v !== 2) mem = fresh();
    // seed rules: every topic's questions (origin "seed"); kept in sync when the knowledge base grows
    const have = new Set(mem.hard_rules.map((r) => r.topic + "|" + r.trigger));
    for (const t of kb.topics) for (const q of t.q) { const n = normalize(q, mem.aliases_map); if (n && !have.has(t.id + "|" + n)) { mem.hard_rules.push({ trigger: n, topic: t.id, origin: "seed", hits: 0 }); have.add(t.id + "|" + n); } }
    const save = () => store.set(key, mem);
    let sim = null, simKey = "";
    const docs = () => { const k = mem.hard_rules.length + ":" + mem.correction_ledger.length; if (k !== simKey) { sim = new Tfidf(); sim.fit(mem.hard_rules.map((r) => r.trigger)); simKey = k; } return sim; };
    const blocked = (n, topic) => mem.correction_ledger.some((c) => c.pattern === n && c.wrong === topic);
    const vague = (n) => UNSAFE.test(n) ? "unsafe" : n.split(" ").length < 2 ? "too short" : "";
    const answerOf = (topic, tier, conf, extra) => { const t = byId.get(topic); return { tier, topic, title: t.title, steps: t.steps, go: t.go || null, tour: t.tour ?? null, chapter: t.chapter, confidence: conf, ...extra }; };
    function log(ep) { mem.stats.total++; mem.stats.byTier[ep.tier]++; if (ep.usedOnlineAI) mem.stats.online++; mem.episodic_log.push(ep); if (mem.episodic_log.length > KEEP) mem.episodic_log.splice(0, mem.episodic_log.length - KEEP); save(); }
    function promote(n, topic, approved) {
      const k = n + "|" + topic; mem.stats.counts[k] = (mem.stats.counts[k] || 0) + 1;
      if (!(approved || mem.stats.counts[k] >= PROMOTE_AFTER) || mem.hard_rules.some((r) => r.trigger === n && r.topic === topic)) return false;
      mem.hard_rules = mem.hard_rules.filter((r) => !(r.trigger === n && r.topic !== topic));
      mem.hard_rules.push({ trigger: n, topic, origin: "promoted", hits: 0 }); mem.stats.promotions++;
      // one new word next to a known question = an alias the owner uses
      const a = n.split(" ");
      for (const r of mem.hard_rules) { if (r.topic !== topic || r.trigger === n) continue; const b = r.trigger.split(" "); if (a.length !== b.length) continue;
        const d = a.map((x, i) => [x, b[i]]).filter(([x, y]) => x !== y); if (d.length === 1 && d[0][0].length >= 3 && !(d[0][0] in mem.aliases_map)) { mem.aliases_map[d[0][0]] = d[0][1]; break; } }
      save(); return true;
    }
    /** Offline only (Tier 1 and 2), instant, no AI: for places that must never call online AI (Mobius records chat). */
    function askLocal(raw) {
      const n = normalize(raw, mem.aliases_map); if (!n) return null; const pad = ` ${n} `;
      const hits = mem.hard_rules.filter((r) => (r.trigger === n || (r.trigger.split(" ").length >= 2 && pad.includes(` ${r.trigger} `))) && !blocked(n, r.topic) && byId.has(r.topic));
      const ep = { at: new Date().toISOString(), raw: String(raw).slice(0, 200), normalized: n, tier: "", topic: "", verified: true, usedOnlineAI: false };
      if (hits.length) { const r = hits.sort((a, b) => (b.trigger === n) - (a.trigger === n) || b.trigger.length - a.trigger.length)[0]; r.hits++; Object.assign(ep, { tier: "tier_1_rule", topic: r.topic }); log(ep); return answerOf(r.topic, ep.tier, 1); }
      const ranked = docs().rank(n, 8).map(([i, s]) => [mem.hard_rules[i], s]).filter(([r]) => byId.has(r.topic) && !blocked(n, r.topic));
      const seen = new Set(), sugg = []; for (const [r, s] of ranked) if (!seen.has(r.topic) && s > 0.2) { seen.add(r.topic); sugg.push({ topic: r.topic, title: byId.get(r.topic).title, score: s }); }
      if (sugg.length && sugg[0].score >= T2_MIN && !(sugg[1] && sugg[0].score - sugg[1].score < T2_MARGIN)) { Object.assign(ep, { tier: "tier_2_memory", topic: sugg[0].topic }); log(ep); promote(n, sugg[0].topic, false); return answerOf(sugg[0].topic, ep.tier, Math.round(sugg[0].score * 100) / 100); }
      return { tier: "miss", suggestions: sugg.slice(0, 3) };
    }
    async function ask(raw) {
      const n = normalize(raw, mem.aliases_map), ep = { at: new Date().toISOString(), raw: String(raw).slice(0, 200), normalized: n, tier: "", topic: "", verified: false, usedOnlineAI: false };
      if (!n) { ep.tier = "fallback_escalated"; log(ep); return { tier: ep.tier, suggestions: [] }; }
      // Tier 1: a known question (exact, or a 2+ word question inside the message)
      const pad = ` ${n} `, hits = mem.hard_rules.filter((r) => (r.trigger === n || (r.trigger.split(" ").length >= 2 && pad.includes(` ${r.trigger} `))) && !blocked(n, r.topic) && byId.has(r.topic));
      if (hits.length) { const r = hits.sort((a, b) => (b.trigger === n) - (a.trigger === n) || b.trigger.length - a.trigger.length)[0]; r.hits++;
        Object.assign(ep, { tier: "tier_1_rule", topic: r.topic, verified: true }); log(ep); return answerOf(r.topic, ep.tier, 1); }
      // Tier 2: similar to a known question; two different topics too close → not a guess
      const ranked = docs().rank(n, 8).map(([i, s]) => [mem.hard_rules[i], s]).filter(([r]) => byId.has(r.topic) && !blocked(n, r.topic));
      const seen = new Set(), sugg = []; for (const [r, s] of ranked) if (!seen.has(r.topic) && s > 0.2) { seen.add(r.topic); sugg.push({ topic: r.topic, title: byId.get(r.topic).title, score: s }); }
      if (sugg.length && sugg[0].score >= T2_MIN && !(sugg[1] && sugg[0].score - sugg[1].score < T2_MARGIN)) {
        Object.assign(ep, { tier: "tier_2_memory", topic: sugg[0].topic, verified: true }); log(ep); promote(n, sugg[0].topic, false);
        return answerOf(sugg[0].topic, ep.tier, Math.round(sugg[0].score * 100) / 100); }
      // Tier 3: online AI — only on a miss, only online, only within 5% of all requests, never for vague/unsafe text
      const online = (opts.isOnline ? opts.isOnline() : navigator.onLine) && typeof opts.onlineAI === "function";
      const gate = (mem.stats.online + 1) / (mem.stats.total + 1) <= CAP;
      if (online && gate && !vague(n)) {
        ep.usedOnlineAI = true;
        for (let tryN = 0; tryN <= 2; tryN++) {   // retry cap 2
          let out = null; try { out = await opts.onlineAI(raw, { topics: kb.topics.map((t) => ({ id: t.id, title: t.title })) }); } catch { out = null; }
          if (!out) break;
          if (out.topic && byId.has(out.topic) && !blocked(n, out.topic)) { Object.assign(ep, { tier: "tier_3_online_ai", topic: out.topic, verified: true }); log(ep); promote(n, out.topic, false); return answerOf(out.topic, ep.tier, 0.8, { online: true }); }
          if (out.text && out.text.trim() && out.text.length <= 900 && !BAD.test(out.text)) { Object.assign(ep, { tier: "tier_3_online_ai", verified: false }); log(ep);
            mem.quarantine.push({ at: ep.at, raw: ep.raw, normalized: n, text: out.text.slice(0, 900) }); mem.quarantine = mem.quarantine.slice(-100); save();
            return { tier: ep.tier, text: out.text, online: true, unverified: true, suggestions: sugg.slice(0, 3) }; }
        }
      }
      ep.tier = "fallback_escalated"; log(ep); mem.quarantine.push({ at: ep.at, raw: ep.raw, normalized: n, reason: vague(n) || "no match" }); mem.quarantine = mem.quarantine.slice(-100); save();
      return { tier: ep.tier, suggestions: sugg.slice(0, 3), reason: vague(n) || (online ? (gate ? "no match" : "online budget used") : "offline") };
    }
    return {
      ask, askLocal, normalize: (t) => normalize(t, mem.aliases_map), topics: kb.topics, topic: (id) => byId.get(id),
      /** the owner (or the person asking) confirms "this is what I meant" → learned now */
      teach(raw, topic) { const n = normalize(raw, mem.aliases_map); const ok = byId.has(topic) && promote(n, topic, true); mem.quarantine = mem.quarantine.filter((q) => q.normalized !== n); save(); return ok; },
      correct(raw, wrongTopic, rightTopic) { const n = normalize(raw, mem.aliases_map); mem.correction_ledger.push({ pattern: n, wrong: wrongTopic, fix: rightTopic, at: new Date().toISOString() }); if (rightTopic) promote(n, rightTopic, true); save(); },
      stats() { const s = mem.stats; return { requests: s.total, onlineCalls: s.online, onlinePct: s.total ? Math.round((1000 * s.online) / s.total) / 10 : 0, byTier: { ...s.byTier }, promotions: s.promotions, rules: mem.hard_rules.length, aliases: Object.keys(mem.aliases_map).length, corrections: mem.correction_ledger.length, waiting: mem.quarantine.length }; },
      quarantine: () => mem.quarantine.slice(), memory: () => JSON.parse(JSON.stringify(mem)),
    };
  }
  root.KelsonBrain = { create, normalize, version: 2 };
})(typeof window !== "undefined" ? window : globalThis);
