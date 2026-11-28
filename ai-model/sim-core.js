/* KELSON daily practice ("simulation") and question forecast — runs on the phone, nothing is sent anywhere.
 * Every day it makes a fresh set of pretend customer questions (new spelling mistakes, fillers, the store's own products,
 * mixed English / Tagalog / Urdu), sends them through the 3 engines with the store's real answers, and scores the result.
 * The mix of questions follows the forecast for that day (payday, weekend, season, business type, and the store's own messages).
 * Misses that have a right answer become practice phrasings the engines learn from. Questions the store cannot answer yet are "gaps". */
  const INTENTS = Object.keys(SIMDATA.seeds);
  const PRIORS = {
    retail: { price: 16, availability: 15, order: 8, hours: 8, delivery: 6, payment: 6, credit: 7, location: 4, contact: 2, menu: 3, returns: 2, discount: 3, wholesale: 3, greeting: 7, thanks: 5, human: 2, other: 3, booking: 0.5, wifi: 0.3, parking: 0.5, dine_in: 0.3 },
    coffee: { price: 14, availability: 8, order: 9, hours: 9, location: 6, delivery: 6, payment: 6, credit: 1, menu: 9, wifi: 4, dine_in: 5, parking: 2, booking: 3, discount: 3, contact: 2, returns: 1, wholesale: 1, greeting: 6, thanks: 5, human: 1.5, other: 3 },
    food: { price: 13, availability: 8, order: 11, hours: 9, location: 6, delivery: 9, payment: 6, credit: 1.5, menu: 10, wifi: 1.5, dine_in: 5, parking: 2, booking: 3, discount: 3, contact: 2, returns: 1, wholesale: 1, greeting: 6, thanks: 5, human: 1.5, other: 3 },
    online: { price: 15, availability: 14, order: 10, delivery: 12, payment: 9, credit: 1.5, returns: 5, discount: 5, wholesale: 3, contact: 3, location: 2, hours: 3, menu: 4, greeting: 5, thanks: 4, human: 3, other: 3, booking: 0.5, wifi: 0, parking: 0, dine_in: 0 },
    service: { booking: 14, price: 14, hours: 10, location: 7, payment: 6, availability: 5, menu: 8, contact: 4, discount: 4, delivery: 2, order: 3, returns: 3, parking: 3, dine_in: 1, credit: 1, wifi: 1, wholesale: 0.5, greeting: 6, thanks: 5, human: 2.5, other: 3 },
  };
  const priorFor = (biz) => PRIORS[biz === "grocery" ? "retail" : biz && biz.startsWith("food") ? "food" : biz] || PRIORS.retail;
  // a small fast random generator: the same day and store always give the same practice set
  function rngOf(seedText) { let h = 1779033703 ^ seedText.length; for (let i = 0; i < seedText.length; i++) { h = Math.imul(h ^ seedText.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    let a = h >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const pick = (r, list) => list[Math.floor(r() * list.length)];
  /** What customers will most likely ask on a date, with the reasons. history = this store's real questions [{intent, at}] */
  function forecast(opts) {
    const o = opts || {}, d = o.date ? new Date(o.date) : new Date(), day = d.getDate(), wd = d.getDay(), mo = d.getMonth() + 1, PK = o.country === "PK";
    const w = { ...priorFor(o.biz) }, why = {}; const bump = (k, f, r) => { if (w[k] == null) return; w[k] *= f; (why[k] ||= []).push(r); };
    const payday = PK ? day <= 5 : [14, 15, 16, 29, 30, 31, 1].includes(day);
    if (payday) { bump("credit", 2, "payday"); bump("payment", 1.3, "payday"); bump("order", 1.2, "payday"); bump("wholesale", 1.2, "payday"); }
    if (wd === 0 || wd === 6) { bump("hours", 1.4, "weekend"); bump("booking", 1.3, "weekend"); bump("delivery", 1.1, "weekend"); bump("dine_in", 1.2, "weekend"); }
    if (!PK && mo === 12) { bump("hours", 1.3, "Christmas season"); bump("delivery", 1.3, "Christmas season"); bump("discount", 1.4, "Christmas season"); bump("wholesale", 1.3, "Christmas season"); }
    if (!PK && mo >= 6 && mo <= 10) bump("delivery", 1.3, "rainy season");
    if (PK && (mo === 6 || mo === 7)) bump("delivery", 1.2, "summer heat");
    let total = 0; for (const k in w) total += w[k];
    const dist = {}; for (const k in w) dist[k] = w[k] / (total || 1);
    // the store's own real questions in the last 30 days count more as they grow
    const real = (o.history || []).filter((x) => x && x.intent && (!x.at || d - new Date(x.at) < 30 * 864e5));
    if (real.length >= 10) { const share = Math.min(0.6, real.length / 100), cnt = {}; for (const x of real) cnt[x.intent] = (cnt[x.intent] || 0) + 1;
      for (const k in dist) dist[k] = (1 - share) * dist[k] + share * ((cnt[k] || 0) / real.length);
      for (const k in cnt) if (cnt[k] / real.length > 0.1) (why[k] ||= []).push("your customers ask this often"); }
    return { date: d.toISOString().slice(0, 10), dist, why, realUsed: real.length };
  }
  const SHORT = [["you", "u"], ["your", "ur"], ["are", "r"], ["please", "pls"], ["what", "wat"], ["thanks", "thx"], ["po", ""], ["ba", ""]];
  const PRE = ["", "", "", "hi ", "hello ", "good morning ", "sir ", "maam ", "po ", "excuse me ", "bhai ", "salam ", "boss ", "ate ", "kuya "];
  const POST = ["", "", "", " po", " please", " pls", " ?", " ??", " thanks", " bhai", " sir", " ba", " na", " yaar", " asap"];
  function typo(r, s) {
    return s.split(" ").map((w) => { if (w.length < 4 || r() > 0.25) return w; const x = r(), i = 1 + Math.floor(r() * (w.length - 2));
      if (x < 0.3) return w.slice(0, i) + w.slice(i + 1); if (x < 0.55) return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2); if (x < 0.75) return w.slice(0, i) + w[i] + w.slice(i);
      return w[0] + w.slice(1).replace(/[aeiou]/g, ""); }).join(" ");
  }
  function variant(r, t, prodNames) {
    let target = null, said = null;
    t = t.replace(/\{([PTDL])\}/g, (m, k) => { if (k === "P" && prodNames.length && r() < 0.75) { target = pick(r, prodNames); return target.short; } const w = pick(r, SIMDATA.fill[k]); if (k === "P") said = w; return w; });
    if (r() < 0.3) for (const [a, b] of SHORT) if (r() < 0.5) t = t.replace(new RegExp("\\b" + a + "\\b", "g"), b);
    t = (pick(r, PRE) + t + pick(r, POST)).replace(/\s+/g, " ").trim();
    if (r() < 0.5) t = typo(r, t);
    return { q: t, target, said };
  }
  const shortName = (n) => n.toLowerCase().replace(/\b\d+(\.\d+)?\s?(g|kg|ml|l|oz|pcs?|pc)\b/g, "").replace(/[()]/g, " ").split(/\s+/).filter(Boolean).slice(0, 3).join(" ");
  /** One practice round. Returns the scorecard; misses that have a right answer are listed for learning. */
  function simulate(opts) {
    const o = opts || {}, F = KelsonFAQ, faqs = o.faqs || [], products = o.products || [], ai = o.ai || null, n = o.n || 120;
    const fc = forecast(o), r = rngOf((o.seed || "") + fc.date);
    const prodNames = products.map((p) => ({ p, short: shortName(p.n) })).filter((x) => x.short.length >= 3);
    const intentOf = (f) => f.intent || F.TOPIC_AI[f.topic] || (ai ? (() => { const x = ai.run(f.q); return x.p >= 0.6 ? x.label : null; })() : null);
    const faqByIntent = {}; for (const f of faqs) { const k = intentOf(f); if (k && !faqByIntent[k]) faqByIntent[k] = f; }
    const keys = Object.keys(fc.dist).filter((k) => SIMDATA.seeds[k] && fc.dist[k] > 0), cum = []; let acc = 0; for (const k of keys) { acc += fc.dist[k]; cum.push(acc); }
    const out = { date: fc.date, n, right: 0, owner: 0, wrong: 0, gap: 0, by: {}, misses: [], wrongs: [], engine: ai ? "ai" : "rules" };
    for (let i = 0; i < n; i++) {
      const x = r() * acc; let k = keys[cum.findIndex((c) => x <= c)] || keys[0];
      const v = variant(r, pick(r, SIMDATA.seeds[k]), prodNames), res = F.answer(v.q, faqs, products, { ai });
      const want = faqByIntent[k]; let verdict;
      // a product the store has: the price must come back; one it may not have ("coke"): right only if the store really sells it, else the owner
      const stocked = v.target ? [v.target.p] : v.said ? F.findProducts(v.said, products).map((y) => y.p) : [];
      if (k === "price" || k === "availability") verdict = stocked.length ? (res.kind === "product" && res.products.some((y) => stocked.includes(y)) ? "right" : res.kind === "none" ? "owner" : "wrong") : (res.kind === "none" ? "owner" : "wrong");
      else if (k === "order") verdict = res.kind === "product" || (res.kind === "faq" && intentOf(res.faq) === "order") ? "right" : res.kind === "none" ? "owner" : "wrong";
      else if (k === "greeting" || k === "thanks") verdict = res.kind === "smalltalk" ? "right" : res.kind === "none" ? "owner" : "wrong";
      else if (k === "human") verdict = res.kind === "human" || res.kind === "none" ? "right" : "wrong";
      else if (k === "other") verdict = res.kind === "none" ? "right" : "wrong";
      else if (!want) verdict = res.kind === "none" || res.kind === "human" ? "gap" : "wrong";
      else verdict = res.kind === "faq" && res.faq === want ? "right" : res.kind === "none" ? "owner" : "wrong";
      out[verdict]++; const b = (out.by[k] ||= { n: 0, right: 0, owner: 0, wrong: 0, gap: 0 }); b.n++; b[verdict]++;
      if (want && verdict !== "right" && !["price", "availability", "order", "greeting", "thanks", "human", "other"].includes(k)) out.misses.push({ q: v.q, intent: k, faqId: want.id });
      if (verdict === "wrong" && out.wrongs.length < 20) out.wrongs.push({ q: v.q, intent: k, got: res.kind === "faq" ? res.faq.q : res.kind });
    }
    out.score = Math.round((100 * out.right) / n);
    out.gaps = Object.entries(out.by).filter(([, b]) => b.gap).map(([k, b]) => ({ intent: k, share: Math.round((100 * b.n) / n), why: fc.why[k] || [] })).sort((a, b) => b.share - a.share);
    out.forecast = Object.entries(fc.dist).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, p]) => ({ intent: k, share: Math.round(p * 100), why: fc.why[k] || [], answered: !!faqByIntent[k] || ["price", "availability", "order", "greeting", "thanks", "human", "other"].includes(k) }));
    return out;
  }
  root.KelsonSim = { simulate, forecast, INTENTS };
