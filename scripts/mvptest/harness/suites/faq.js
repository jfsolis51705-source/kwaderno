/* KELSON customer chat engine — runs fully offline, no AI, nothing is sent anywhere.
 * Three engines answer a customer's question:
 *   1. Meaning engine: the KELSON meaning model (a small neural network, meaning.js) when it has loaded; until then
 *      topic rules that find what the question is about (hours, place, delivery, payment, price…) in English, Tagalog and Urdu.
 *   2. Word engine: compares the words with each saved question, forgiving spelling mistakes (letter-group matching).
 *   3. Product engine: finds products from the store's list and answers with the price.
 * When none is sure, the question goes to the owner (a person answers last).
 * The same file is used by the shop page and copied into the KELSON app. */
(function (root) {
  "use strict";
  const norm = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  const TOPICS = {
    hours: ["jam buka", "jam berapa", "buka", "tutup", "jam operasional", "hari ini", "open", "opens", "opening", "close", "closes", "closing", "closed", "hours", "what time", "oras", "anong oras", "bukas", "sarado", "sara", "kailan", "schedule", "today", "sunday", "linggo", "holiday", "khula", "khuli", "band", "waqt", "timing", "کھلا", "کھلی", "بند", "وقت", "ٹائم"],
    where: ["dimana", "di mana", "alamat", "lokasi", "letak", "where", "address", "location", "located", "place", "direction", "directions", "map", "landmark", "saan", "nasaan", "lugar", "kahan", "pata", "jagah", "کہاں", "پتہ", "جگہ"],
    deliver: ["antar", "kirim", "ongkir", "diantar", "pengiriman", "deliver", "delivery", "deliveries", "ship", "shipping", "courier", "rider", "fee", "hatid", "ihatid", "padala", "pahatid", "dala", "pickup", "pick up", "pohncha", "پہنچا", "ڈیلیوری", "ڈلیوری"],
    pay: ["bayar", "pembayaran", "tunai", "transfer", "qris", "dompet digital", "kasbon", "pay", "payment", "payments", "paying", "cash", "ewallet", "e wallet", "wallet", "bank", "transfer", "card", "cod", "bayad", "magbayad", "pambayad", "adayegi", "ادائیگی", "نقد", "ادھار", "credit", "utang", "installment", "hulugan"],
    price: ["harga", "berapa", "berapaan", "harganya", "price", "prices", "how much", "cost", "costs", "magkano", "presyo", "halaga", "kitna", "kitne", "kitni", "qeemat", "rate", "قیمت", "کتنا", "کتنے", "کتنی"],
    have: ["ada", "tersedia", "stok", "masih ada", "habis", "have", "available", "availability", "stock", "in stock", "sold out", "meron", "mayroon", "may", "wala", "ubos", "hai", "milta", "milega", "ہے", "ملتا", "ملے", "دستیاب"],
    order: ["pesan", "beli", "mau beli", "order", "pesanan", "order", "buy", "purchase", "reserve", "book", "booking", "appointment", "bili", "bumili", "bibili", "pabili", "magpa", "kharid", "mangwana", "آرڈر", "خرید", "بکنگ"],
    contact: ["hubungi", "nomor", "telepon", "wa", "kontak", "contact", "call", "phone", "number", "text", "message", "chat", "tawag", "tumawag", "numero", "raabta", "رابطہ", "فون", "نمبر"],
    menu: ["jual apa", "menu", "produk", "daftar", "menu", "sell", "selling", "products", "items", "catalog", "list", "offer", "services", "service", "benta", "tinda", "paninda", "ano meron", "مینو", "سروس", "چیزیں"],
    returns: ["tukar", "kembalikan", "rusak", "retur", "return", "refund", "exchange", "warranty", "damaged", "broken", "palit", "papalitan", "sira", "wapas", "badal", "واپس", "بدل", "خراب"],
  };
  const INTENT = new Set(["have", "price", "order"]);
  const STOP = new Set("a an the is are am do does did you your we our i me my to of in on at for and or it this that can could would will please po ba ang ng sa na mga ko mo ka ako ikaw kayo ninyo nyo din rin lang naman yung yun ay kay hello hi good morning hey sir maam ma am kya hai ka ki ke se ko main aap ap".split(" "));
  const toks = (s) => norm(s).split(" ").filter((w) => w && !STOP.has(w));
  const grams = (w) => { const s = ` ${w} `, g = new Set(); for (let i = 0; i < s.length - 2; i++) g.add(s.slice(i, i + 3)); return g; };
  const gsim = (a, b) => { if (a === b) return 1; const A = grams(a), B = grams(b); let n = 0; for (const x of A) if (B.has(x)) n++; return n / (A.size + B.size - n || 1); };
  const lev = (a, b, max) => { if (Math.abs(a.length - b.length) > max) return max + 1; let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const cur = [i]; let low = i; for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (cur[j] < low) low = cur[j]; } if (low > max) return max + 1; prev = cur; } return prev[b.length]; };
  // one word against another: exact 1; one typo in a short word or two in a long word ≈ 0.7; else letter-group likeness
  const wsim = (x, w) => { if (x === w) return 1; const m = Math.min(x.length, w.length); if (m < 3) return 0;
    const d = lev(x, w, m >= 6 ? 2 : 1); if (d <= (m >= 6 ? 2 : 1) && x[0] === w[0]) return 0.75; if (x.length > 3 && w.length > 3 && (x.startsWith(w) || w.startsWith(x))) return 0.7; return m >= 4 ? gsim(x, w) : 0; };
  const fuzzyHas = (list, w) => { let best = 0; for (const x of list) { const s = wsim(x, w); if (s > best) best = s; if (best === 1) break; } return best; };
  const ALIAS = { coke: "coca cola", softdrink: "soft drink", sopdrinks: "soft drink", ciggy: "cigarette", yosi: "cigarette", load: "prepaid load", kape: "coffee", chai: "tea", pandesal: "pan de sal" };
  /** Engine 1: which topics a text is about. */
  function topics(text) {
    const t = ` ${norm(text)} `, words = t.trim().split(" "), out = new Set();
    for (const [k, list] of Object.entries(TOPICS)) for (const p of list) {
      const n = norm(p); if (!n) continue;
      if (t.includes(` ${n} `) || (!n.includes(" ") && n.length >= 4 && fuzzyHas(words, n) >= 0.7)) { out.add(k); break; }
    }
    return out;
  }
  /** Engine 2: word likeness, forgiving typos; rare words count more. */
  function wordScore(qt, ft, idf) {
    if (!qt.length || !ft.length) return 0; let hit = 0, tot = 0;
    for (const w of ft) { const wt = idf(w); tot += wt; const s = fuzzyHas(qt, w); if (s >= 0.5) hit += wt * s; }
    let back = 0; for (const w of qt) if (fuzzyHas(ft, w) >= 0.5) back++;
    return 0.6 * (hit / (tot || 1)) + 0.4 * (back / qt.length);
  }
  /** Engine 3: products named in the question. */
  function findProducts(q, products, max) {
    const qt = toks(q).flatMap((w) => (ALIAS[w] ? [w, ...ALIAS[w].split(" ")] : [w])); if (!qt.length) return [];
    const out = [];
    for (const p of products || []) {
      const pt = toks(p.n).filter((w) => w.length >= 3 && !/^\d/.test(w)); if (!pt.length) continue;
      let hit = 0, strong = false;
      for (const w of pt) { const s = fuzzyHas(qt, w); if (s >= 0.55) { hit += s; if (w.length >= 4) strong = true; } }
      const score = hit / Math.min(pt.length, 3);
      if (strong && score >= 0.5) out.push({ p, score: Math.min(1, score) });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, max || 4);
  }
  function build(faqs) {
    const items = (faqs || []).filter((f) => f && f.q && f.a).map((f) => { const all = [f.q, ...(f.alt || [])].join(" "); return { f, t: toks(all), tp: new Set([...topics(all), ...(f.topic ? [f.topic] : [])]) }; });
    const df = new Map(); for (const it of items) for (const w of new Set(it.t)) df.set(w, (df.get(w) || 0) + 1);
    const N = items.length || 1, idf = (w) => Math.log(1 + N / (df.get(w) || 0.5));
    return { items, idf };
  }
  // the meaning model's names for what a customer wants, matched to the topics the auto answers carry
  const AI_TOPIC = { hours: "hours", location: "where", delivery: "deliver", payment: "pay", contact: "contact", menu: "menu", order: "order", returns: "returns" };
  const TOPIC_AI = Object.fromEntries(Object.entries(AI_TOPIC).map(([a, t]) => [t, a]));
  /** Answer one question. Returns {kind:"faq"|"product"|"human"|"smalltalk"|"none", faq, products, score, engines}.
   *  With opts.ai (the KELSON meaning model) engine 1 is the AI; without it, engine 1 is the topic rules. */
  function answer(q, faqs, products, opts) {
    const o = opts || {}, ai = o.ai || null, idx = build(faqs), qt = toks(q), qtp = topics(q);
    const r = ai ? ai.run(q) : null;
    if (r && r.label === "human" && r.p >= 0.5) return { kind: "human", score: r.p, intent: r.label, engines: { meaning: +r.p.toFixed(2), word: 0, product: 0 } };
    if (r && (r.label === "greeting" || r.label === "thanks") && r.p >= 0.6 && qt.length <= 4) return { kind: "smalltalk", intent: r.label, score: r.p, engines: { meaning: +r.p.toFixed(2), word: 0, product: 0 } };
    let best = null;
    for (const it of idx.items) {
      const word = wordScore(qt, it.t, idx.idf); let first, score;
      if (r) {
        const ff = it.f, intent = ff.intent || TOPIC_AI[ff.topic] || ai.run(ff.q).label;
        let sim = 0; for (const x of [ff.q, ...(ff.alt || [])]) sim = Math.max(sim, ai.cos(r.vec, ai.run(x).vec));
        const match = intent === r.label ? r.p : 0;
        first = Math.max(sim, match);
        score = Math.max(0.55 * first + 0.45 * word, word * 0.85, match >= (o.match || 0.4) ? 0.45 + 0.25 * sim + 0.2 * word : 0);
      } else {
        // "have", "price" and "order" say what the customer wants to do, not what about: only subject topics are compared
        const qs = [...qtp].filter((x) => !INTENT.has(x)), fs = [...it.tp].filter((x) => !INTENT.has(x));
        let inter = 0; for (const x of qs) if (fs.includes(x)) inter++;
        const uni = new Set([...qs, ...fs]).size;
        first = uni ? inter / uni : 0;
        score = Math.max(first * 0.6 + word * 0.4, word * 0.85, inter ? 0.42 + 0.2 * word : 0);
      }
      if (!best || score > best.score) best = { it, score, first, word };
    }
    const prods = findProducts(q, products);
    const wantsProduct = r ? ["price", "availability", "order", "other"].includes(r.label) || r.p < 0.5 : qtp.has("price") || qtp.has("have") || qtp.has("order") || !qtp.size;
    const engines = { [r ? "meaning" : "topic"]: best ? +best.first.toFixed(2) : 0, word: best ? +best.word.toFixed(2) : 0, product: prods[0] ? +prods[0].score.toFixed(2) : 0 };
    const sure = o.sure || (r ? 0.45 : 0.4), extra = r ? { intent: r.label, intentP: +r.p.toFixed(2) } : {};
    if (prods.length && (wantsProduct || !best || best.score < sure + 0.15)) return { kind: "product", products: prods.map((x) => x.p), score: prods[0].score, engines, ...extra };
    if (best && best.score >= sure && !(r && r.label === "other" && r.p >= 0.6 && best.word < 0.5)) return { kind: "faq", faq: best.it.f, score: best.score, engines, ...extra };
    if ((r ? r.label === "price" || r.label === "availability" : qtp.has("price") || qtp.has("have")) && qt.length) return { kind: "none", reason: "product", score: 0, engines, ...extra };
    return { kind: "none", score: best ? best.score : 0, engines, ...extra };
  }
  /** How alike two questions are (0..1): used to group questions customers keep asking. */
  function similar(a, b) {
    const ta = toks(a), tb = toks(b), pa = topics(a), pb = topics(b); if (!ta.length || !tb.length) return 0;
    let hit = 0; for (const w of ta) if (fuzzyHas(tb, w) >= 0.55) hit++;
    let tp = 0; for (const x of pa) if (pb.has(x)) tp++;
    const w = hit / Math.max(ta.length, tb.length), t = pa.size || pb.size ? tp / new Set([...pa, ...pb]).size : 0;
    return Math.max(w, 0.5 * w + 0.5 * t);
  }
  root.KelsonFAQ = { answer, topics, similar, findProducts, norm, toks, ALIAS, TOPICS, AI_TOPIC, TOPIC_AI };
})(typeof window !== "undefined" ? window : globalThis);
