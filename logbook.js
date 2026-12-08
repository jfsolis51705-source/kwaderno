/* KELSON Scan — Logbook: photo of a handwritten page (logbook, notebook, receipt) → sales or stock-in.
 *
 * Works offline after the first use: the handwriting reader (Tesseract 5, ~7 MB) is bundled with this app and kept
 * on the phone. Nothing is sent to any AI or server. Steps:
 *   1. capture the page (live camera, or a photo from the gallery)
 *   2. clean it: straighten (deskew), remove notebook ruled lines, local-contrast black & white + a gray copy
 *   3. read it twice (black & white, gray) and keep the reading that matches more of the store's products
 *   4. each line → qty · product · amount, matched with KELSON's own rules (store products, Filipino spellings,
 *      learned corrections, qty from amount ÷ price), checked against the page's written total
 *   5. review → send to KELSON (straight away when it's open, otherwise kept and sent later)
 * The store's product list comes from KELSON (kept on this phone) so matching also works offline. */
(() => {
  "use strict";
  const api = window.__kwscanApi; if (!api) return;
  // headless: the same reading steps run inside KELSON itself (its own photo button), without the scanner's screens
  const HEADLESS = !!api.headless;
  const $ = (id) => document.getElementById(id);
  const el = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === "text") e.textContent = v; else if (k.startsWith("on")) e[k] = v; else if (v === true) e.setAttribute(k, ""); else if (v !== false && v != null) e.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) e.append(c); return e; };
  const store = api.store, toast = api.toast;
  const CAT_KEY = "kwscan-catalog", PEND_KEY = "kwscan-logbook-pending";
  const APP_BASE = (api.RETURN && api.RETURN.split("#")[0]) || "https://claude.ai/artifact/8JVsaCApj6gs8P2kSzpASY";
  const peso = (n) => "₱" + (Number(n) || 0).toFixed(2);
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  // ---------- the store's products (from KELSON, kept on this phone) ----------
  let catalog = store.get(CAT_KEY, null); // { products:[{id,name,price,cost,sold}], learned:[{raw,to}], dict:[{from,to}], at }
  // KELSON puts the store's product list in the link (after the #): the Logbook knows the stock even in another browser
  try {
    const m = location.hash.match(/[#&]cat=([A-Za-z0-9_-]+)/);
    if (m) {
      const j = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")))));
      catalog = { ...(catalog || {}), country: j.c === "ID" ? "ID" : "PH", at: Date.now(),
        products: (Array.isArray(j.p) ? j.p : []).slice(0, 5000).map(([id, name, price, code]) => ({ id: String(id), name: String(name || "").slice(0, 120), price: Number(price) || 0, cost: 0, sold: 0, codes: code ? [String(code)] : [] })),
        learned: [...(catalog?.learned || []), ...(Array.isArray(j.l) ? j.l : []).map(([raw, to]) => ({ raw: String(raw), to: String(to) }))].slice(-300) };
      store.set(CAT_KEY, catalog);
      history.replaceState(null, "", location.pathname + location.search);
    }
  } catch { /* the list from KELSON's tab, or the one kept on this phone */ }
  const opener = api.opener;
  // Logbook pages can hold customer names (utang), so they go only to the KELSON tab that answered our hello,
  // at the address it answered from — never to whatever page happened to open the scanner.
  let openerOrigin = null;
  if (opener) {
    try { opener.postMessage({ type: "kw-hello" }, "*"); } catch { /* KELSON closed */ } // the hello carries no data
    window.addEventListener("message", (e) => {
      if (e.source !== opener || !e.data || e.data.type !== "kw-catalog" || !Array.isArray(e.data.products)) return;
      openerOrigin = e.origin;
      catalog = { products: e.data.products.slice(0, 5000).map((p) => ({ id: String(p.id), name: String(p.name || "").slice(0, 120), price: Number(p.price) || 0, cost: Number(p.cost) || 0, sold: Number(p.sold) || 0, codes: Array.isArray(p.codes) ? p.codes.map(String).slice(0, 10) : [] })),
        learned: (e.data.learned || []).slice(-300), dict: (e.data.dict || []).slice(0, 500), at: Date.now(),
        customers: (e.data.customers || []).slice(0, 3000).map((c) => ({ id: String(c.id), name: String(c.name || "").slice(0, 80) })),
        hand: (e.data.hand || []).slice(0, 12).filter((x) => x && x.id && x.g && typeof x.g === "object").map((x) => ({ id: String(x.id), name: String(x.name || "").slice(0, 40), g: x.g })) }; // handwriting samples: on this phone only
      store.set(CAT_KEY, catalog); renderCam();
    });
  }
  const products = () => catalog?.products || [];

  // ---------- matching rules (same as KELSON's logbook reader) ----------
  const fold = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  function lev(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let prev = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; }
  const SEED = [["coke", "coca cola"], ["koke", "coca cola"], ["cocacola", "coca cola"], ["sprite", "sprite"], ["royal", "royal"], ["pepsi", "pepsi"],
    ["pancit", "pancit canton"], ["canton", "pancit canton"], ["luckyme", "lucky me"], ["nudols", "noodles"], ["nudels", "noodles"], ["sardinas", "sardines"], ["sardin", "sardines"],
    ["itlog", "egg"], ["eggs", "egg"], ["kape", "coffee"], ["asukal", "sugar"], ["bigas", "rice"], ["mantika", "cooking oil"], ["toyo", "soy sauce"], ["suka", "vinegar"],
    ["patis", "fish sauce"], ["asin", "salt"], ["sabon", "soap"], ["shampo", "shampoo"], ["yosi", "cigarettes"], ["sigarilyo", "cigarettes"], ["yelo", "ice"],
    ["tinapay", "bread"], ["gatas", "milk"], ["kandila", "candle"], ["posporo", "matches"], ["sopdrinks", "softdrinks"], ["dtrgent", "detergent"], ["detirgent", "detergent"]];
  const IGNORE = new Set(["pcs", "pc", "piraso", "x", "php", "p", "pesos", "peso", "each", "bawat", "ea", "at"]);
  const SKIP = new Set(["total", "kabuuan", "date", "petsa", "benta", "sales", "stock", "in", "page", "pahina", "sub", "subtotal"]);
  const TOTAL_WORDS = /\b(total|kabuuan|tot|sum|lahat)\b/i;
  const DATE_WORDS = /\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec|enero|pebrero|marso|abril|mayo|hunyo|hulyo|agosto|setyembre|oktubre|nobyembre|disyembre|lunes|martes|miyerkules|huwebes|biyernes|sabado|linggo)[a-z]*\b|\b\d{1,2}[\/.-]\d{1,2}([\/.-]\d{2,4})?\b/i;
  const DIGITISH = { o: "0", d: "0", q: "9", l: "1", i: "1", "|": "1", "!": "1", z: "2", s: "5", b: "8", g: "9", t: "7" };
  const dictAll = () => { const m = new Map(SEED.map(([f, t]) => [f, t])); for (const e of catalog?.dict || []) if (e.from && e.to) m.set(fold(e.from), fold(e.to)); return m; };
  function asNumber(tok) {
    let t = String(tok).replace(/^(₱|php|p)(?=[\dOoIl|])/i, "").replace(/^[x@×]+|[x×]+$/gi, "").replace(/[.,\-]+$/, "");
    if (!t) return null;
    const digits = (t.match(/\d/g) || []).length;
    if (!digits || digits / t.length < 0.5 || t.length > 8) return null;
    t = t.replace(/[A-Za-z|!]/g, (c) => DIGITISH[c.toLowerCase()] ?? c);
    return /^\d+([.,]\d{1,2})?$/.test(t) ? Number(t.replace(",", ".")) : null;
  }
  const bigrams = (x) => { const t = x.replace(/\s+/g, ""), out = new Map(); for (let i = 0; i < t.length - 1; i++) { const g = t.slice(i, i + 2); out.set(g, (out.get(g) || 0) + 1); } return out; };
  function dice(a, b) { const A = bigrams(a), B = bigrams(b); let n = 0, ta = 0, tb = 0; for (const v of A.values()) ta += v; for (const v of B.values()) tb += v; for (const [g, v] of A) n += Math.min(v, B.get(g) || 0); return ta + tb ? (2 * n) / (ta + tb) : 0; }
  function normalize(text) {
    const dict = dictAll(); let t = " " + fold(text) + " ";
    for (const [f, to] of dict) if (f.includes(" ") && t.includes(" " + f + " ")) t = t.replace(" " + f + " ", " " + to + " ");
    const keys = [...dict.keys()].filter((k) => !k.includes(" ") && k.length >= 4), out = [];
    for (const w of t.trim().split(" ").filter(Boolean)) {
      if (IGNORE.has(w)) continue;
      if (dict.has(w)) { out.push(dict.get(w)); continue; }
      const near = w.length >= 4 ? keys.find((k) => Math.abs(k.length - w.length) <= 1 && lev(k, w) <= 1) : null;
      out.push(near ? dict.get(near) : w);
    }
    return out.join(" ");
  }
  const close = (t, w) => t === w || (w.length >= 4 && t.length >= 4 && lev(t, w) <= (w.length >= 7 ? 2 : 1));
  // handwriting look-alikes: swapping these costs less than other letters (a↔o, n↔u, l↔t, 5↔s…)
  const LOOK = (() => { const m = new Map(), add = (g, c) => { for (const a of g) for (const b of g) if (a !== b) m.set(a + b, Math.min(m.get(a + b) ?? 1, c)); };
    ["aoeuqd", "ce", "nuhmr", "mw", "uvw", "litfj1", "tf", "rn", "s5j", "b6h8", "g9qy", "kh", "yv", "z2", "37", "o0", "dcl", "pf", "bd"].forEach((g) => add(g, 0.4)); return m; })();
  function wdist(a, b) { // edit distance where look-alike swaps are cheap
    const m = a.length, n = b.length; let prev = Array.from({ length: n + 1 }, (_, j) => j * 0.9);
    for (let i = 1; i <= m; i++) { const cur = [i * 0.9]; for (let j = 1; j <= n; j++) { const x = a[i - 1], y = b[j - 1]; cur[j] = Math.min(prev[j] + 0.9, cur[j - 1] + 0.9, prev[j - 1] + (x === y ? 0 : LOOK.get(x + y) ?? 1)); } prev = cur; }
    return prev[n];
  }
  const wsim = (t, w) => Math.max(0, 1 - wdist(t, w) / Math.max(t.length, w.length));
  const SIZE_RE = /^\d+(\.\d+)?(g|gm|ml|l|kg|pc|pcs|s)$/;
  /** How well messy handwriting fits a product name: each name word against its best look-alike in the line. */
  function shapeScore(qt, pn) {
    const pt = pn.split(" ").filter((w) => w.length >= 2 && !SIZE_RE.test(w)); if (!pt.length || !qt.length) return 0;
    const cand = [...qt, ...qt.slice(1).map((t, i) => qt[i] + t)]; // also two pieces read apart ("afrita da")
    let a = 0, wt = 0;
    for (const w of pt) { const num = /^\d+$/.test(w), k = num ? 2 : Math.min(w.length, 8);
      let best = Math.max(...cand.map((t) => (num && /^\d+$/.test(t) && t !== w ? 0 : wsim(t, w))));
      if (num && qt[0] && qt[0].length >= 2 && qt[0].length <= 4 && !/^\d+$/.test(qt[0])) best = Math.max(best, 0.55); // "555" written first, read as a scribble ("JI", "STS")
      a += best * k; wt += k; }
    // and the other way: the words written on the line should be explained by the name (a short name fits anything)
    const lw = qt.filter((t) => t.length >= 3 && !/^\d+$/.test(t)); let b = 0, bt = 0;
    for (const t of lw) { const k = Math.min(t.length, 8); b += Math.max(...pt.map((w) => wsim(t, w))) * k; bt += k; }
    return bt ? (a / wt) * 0.6 + (b / bt) * 0.4 : a / wt;
  }
  function match(rawName) {
    const key = fold(rawName), learned = [...(catalog?.learned || [])].reverse().find((x) => x.raw === key);
    if (learned) { const p = products().find((x) => fold(x.name) === fold(learned.to)); if (p) return { p, score: 1, learned: true }; }
    const n = normalize(rawName); if (!/[a-z]/.test(n)) return { p: null, score: 0 };
    const qt = n.split(" "); let best = null;
    for (const p of products()) {
      const pn = fold(p.name), pt = pn.split(" ").filter((w) => w.length >= 2); if (!pt.length) continue;
      const m = pt.filter((w) => qt.some((t) => close(t, w))).length, prec = qt.filter((t) => pt.some((w) => close(t, w))).length / qt.length, rec = m / pt.length;
      const score = Math.max(m ? (2 * rec * prec) / (rec + prec) : 0, dice(n, pn) * 0.9, shapeScore(qt, pn) * 0.92);
      if (!best || score > best.score + 1e-9 || (Math.abs(score - best.score) < 1e-9 && p.sold > best.p.sold)) best = { p, score };
    }
    return best && best.score >= 0.4 ? { p: best.p, score: best.score } : { p: null, score: best?.score || 0 };
  }
  /** Every product's fit for one line (for the page-wide pass that gives each line its own product). */
  function scoresFor(rawName) {
    const n = normalize(rawName); if (!/[a-z]/.test(n)) return [];
    const qt = n.split(" ");
    return products().map((p) => { const pn = fold(p.name); return { p, s: Math.max(dice(n, pn) * 0.9, shapeScore(qt, pn) * 0.92) }; }).sort((a, b) => b.s - a.s);
  }
  let brandNums = { k: "", set: new Set() }; // number brands like 555, from the store's products and the product list
  function parseLine(text, conf, cell) {
    let raw = String(text || "").trim();
    // a number standing alone at the far right (its own column) is the quantity, read from its own picture
    if (cell && cell.n != null) raw = raw.replace(/\s{2,}\S{1,3}\s*$/, "").trim();
    // stock pages: a lone number far right after a wide gap is the quantity, also when its column wasn't found
    if (!cell && page?.kind === "stock") { const m = raw.match(/\s{3,}(\S{1,2})\s*$/); const t = m && /^\d{1,2}$/.test(m[1]) ? Number(m[1]) : null;
      if (t != null && t > 0 && t < 100) { cell = { n: t, soft: true }; raw = raw.slice(0, m.index).trim(); } }
    const toks = raw.replace(/^[^A-Za-z0-9₱£$§]+/, "").replace(/[,;:=]/g, " ").replace(/^(\d{1,2})([A-Za-z]{2,})/, "$1 $2").replace(/([A-Za-z]{3,})(\d+)\b/g, "$1 $2").split(/\s+/).filter(Boolean);
    const bk = products().length + ":" + gs1List.length;
    if (brandNums.k !== bk) brandNums = { k: bk, set: new Set([...products().map((p) => p.name), ...gs1List.map((g) => g.f)].flatMap((nm) => { const w = fold(nm).split(" ")[0]; return /^\d{3,}$/.test(w) ? [w] : []; })) };
    const brands = brandNums.set;
    // the first word may be a number brand ("555") misread by the reader: £55, S55, 5S5 → 555
    if (toks.length > 1) { const lk = toks[0].replace(/[£$§Ss]/g, "5").replace(/[Oo]/g, "0").replace(/[Il|]/g, "1").replace(/B/g, "8").replace(/[Zz]/g, "2");
      if (/^\d{3,}$/.test(lk) && brands.has(lk)) toks[0] = lk; else toks[0] = toks[0].replace(/^[£$§]+/, "") || toks[0]; }
    const nums = [], words = [];
    const SIZE = /^\d+(\.\d+)?(g|gm|gms|grams?|ml|l|kg|mg|oz|cl)$/i; // "155g", "1.5L": a size, part of the name
    toks.forEach((t, i) => { const n = SIZE.test(t) ? null : asNumber(t); const brand = n != null && i + 1 < toks.length && asNumber(toks[i + 1]) == null && (brands.has(fold(t)) || (i === 0 && /^\d{3,}$/.test(t))); if (n != null && !brand) nums.push({ n, i }); else words.push(t); });
    let qty = null, amount = null;
    // stock-in: "555 sardines 155g 4" — a big number in the middle is the size; the small whole number at the end is the quantity
    const lastN = nums[nums.length - 1];
    if (page?.kind === "stock" && nums.length >= 2 && !(Number.isInteger(nums[0].n) && nums[0].n > 0 && nums[0].n < 100) && Number.isInteger(lastN.n) && lastN.n > 0 && lastN.n < 100 && lastN.i === toks.length - 1) {
      qty = lastN.n; for (const x of nums.slice(0, -1)) words.push(String(x.n)); nums.splice(0, nums.length - 1); }
    else if (nums.length >= 2) { const a = nums[0].n; if (Number.isInteger(a) && a > 0 && a < 100) qty = a; amount = nums[nums.length - 1].n; }
    else if (nums.length === 1 && qty == null) { const a = nums[0].n; if (nums[0].i === 0 && Number.isInteger(a) && a > 0 && a < 100) qty = a; else amount = a; }
    const name = words.join(" ");
    const looksTotal = TOTAL_WORDS.test(raw) || words.some((w) => { const f = fold(w); return f.length >= 3 && (lev(f, "total") <= 1 || lev(f, "kabuuan") <= 2); });
    const isTotal = looksTotal && amount != null;
    if (cell && cell.n != null) { qty = cell.n; amount = null; }
    const isDate = DATE_WORDS.test(raw) && words.length <= 3;
    const header = isTotal || isDate || looksTotal || !toks.length || !/[a-z]/i.test(name) || toks.every((t) => SKIP.has(fold(t)) || asNumber(t) != null);
    const m = header ? { p: null, score: 0 } : match(name);
    let note = null; const price = m.p ? m.p.price / 100 : null;
    // the amount ÷ the product's price tells the qty: fills a missing qty, fixes a misread one ("1" read as "7"),
    // and a slightly misread amount (87 for 3 × ₱28 = 84) is not flagged
    if (m.p && amount != null && price) {
      const r = amount / price, n = Math.round(r);
      // only digits that handwriting readers mix up are corrected (1↔7, 2↔7, 3↔8, 4↔9, 5↔6, 6↔8); anything else is just flagged
      const LOOKALIKE = new Set(["1-7", "7-1", "2-7", "7-2", "3-8", "8-3", "4-9", "9-4", "5-6", "6-5", "6-8", "8-6", "1-4", "4-1"]);
      if (n >= 1 && n < 100 && Math.abs(r - n) < 0.12) { if (qty == null) { qty = n; note = "fromAmount"; } else if (qty !== n) { if (LOOKALIKE.has(qty + "-" + n)) { qty = n; note = "qtyFixed"; } else note = "mismatch"; } }
      else if (qty != null && Math.abs(qty * price - amount) > Math.max(1, amount * 0.1)) note = "mismatch";
    }
    return { raw: cell && cell.n != null ? raw + "  · " + cell.n : raw, name, conf: Math.round(conf ?? 0), qty: qty ?? 1, qcell: !!(cell && cell.n != null), qsoft: !!cell?.soft, hasNum: nums.length > 0 || !!(cell && cell.n != null && !cell.soft), qpics: cell?.pics || null, qread: cell?.n ?? null, amount, auto: m.p?.id || "", pid: m.p?.id || "", score: m.score, learned: !!m.learned, note, header, isTotal };
  }

  // ---------- photo cleanup ----------
  function toGray(img, maxSide) {
    const k = Math.min(2, maxSide / Math.max(img.width, img.height)), W = Math.round(img.width * k), H = Math.round(img.height * k);
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data, g = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    return { g, W, H, c };
  }
  /** Bradley local threshold: ink → 1, paper → 0 (shadows and uneven light don't matter). */
  function inkMap(g, W, H, rFrac = 1 / 50, T = 0.15) {
    const I = new Float64Array((W + 1) * (H + 1)), out = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += g[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
    const r = Math.max(6, Math.round(Math.max(W, H) * rFrac));
    for (let y = 0; y < H; y++) { const y0 = Math.max(0, y - r), y1 = Math.min(H - 1, y + r);
      for (let x = 0; x < W; x++) { const x0 = Math.max(0, x - r), x1 = Math.min(W - 1, x + r), area = (x1 - x0 + 1) * (y1 - y0 + 1);
        const sum = I[(y1 + 1) * (W + 1) + x1 + 1] - I[y0 * (W + 1) + x1 + 1] - I[(y1 + 1) * (W + 1) + x0] + I[y0 * (W + 1) + x0];
        out[y * W + x] = g[y * W + x] * area < sum * (1 - T) ? 1 : 0; } }
    return out;
  }
  /** How tilted is the writing? Try −8°…8° and keep the angle where ink lines up in rows (sharpest row profile). */
  function skewAngle(ink, W, H) {
    const pts = []; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (ink[y * W + x]) pts.push(x - W / 2, y - H / 2);
    if (pts.length < 200) return 0;
    let best = 0, bestV = -1;
    for (let a = -8; a <= 8.001; a += 0.5) {
      const r = (a * Math.PI) / 180, s = Math.sin(r), c = Math.cos(r), bins = new Float32Array(H * 2 + 10);
      for (let i = 0; i < pts.length; i += 2) { const y = Math.round(-pts[i] * s + pts[i + 1] * c + H); if (y >= 0 && y < bins.length) bins[y]++; }
      let v = 0; for (let i = 1; i < bins.length; i++) { const d = bins[i] - bins[i - 1]; v += d * d; }
      if (v > bestV) { bestV = v; best = a; }
    }
    return best;
  }
  function rotate(img, deg) {
    if (!deg) return img;
    const r = (deg * Math.PI) / 180, W = img.width, H = img.height, c = document.createElement("canvas"); c.width = W; c.height = H;
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.translate(W / 2, H / 2); x.rotate(-r); x.drawImage(img, -W / 2, -H / 2); return c;
  }
  /** Black & white copy with notebook ruled lines and margin lines removed, plus a contrast-stretched gray copy. */
  function cleanPage(img) {
    // 1) straighten
    const small = toGray(img, 700), angle = skewAngle(inkMap(small.g, small.W, small.H), small.W, small.H);
    const straight = rotate(img, angle);
    const { g, W, H } = toGray(straight, 2000);
    // 2) ink map, then drop long thin horizontal / vertical lines (printed rules), keep handwriting
    const ink = inkMap(g, W, H);
    for (let y = 0; y < H; y++) { let n = 0; for (let x = 0; x < W; x++) n += ink[y * W + x]; if (n > W * 0.45) for (let x = 0; x < W; x++) { const up = y > 2 && ink[(y - 3) * W + x], dn = y < H - 3 && ink[(y + 3) * W + x]; if (!(up && dn)) ink[y * W + x] = 0; } }
    for (let x = 0; x < W; x++) { let n = 0; for (let y = 0; y < H; y++) n += ink[y * W + x]; if (n > H * 0.6) for (let y = 0; y < H; y++) { const l = x > 2 && ink[y * W + x - 3], r = x < W - 3 && ink[y * W + x + 3]; if (!(l && r)) ink[y * W + x] = 0; } }
    const bw = document.createElement("canvas"); bw.width = W; bw.height = H; const bx = bw.getContext("2d"), bim = bx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) { const v = ink[i] ? 0 : 255; bim.data[i * 4] = bim.data[i * 4 + 1] = bim.data[i * 4 + 2] = v; bim.data[i * 4 + 3] = 255; } bx.putImageData(bim, 0, 0);
    // 3) gray copy with stretched contrast (keeps thin pen strokes that black & white can break)
    const sorted = Float32Array.from(g).sort(), lo = sorted[Math.floor(g.length * 0.02)], hi = sorted[Math.floor(g.length * 0.98)], span = Math.max(1, hi - lo);
    const gr = document.createElement("canvas"); gr.width = W; gr.height = H; const gx = gr.getContext("2d"), gim = gx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) { const v = Math.max(0, Math.min(255, ((g[i] - lo) / span) * 255)); gim.data[i * 4] = gim.data[i * 4 + 1] = gim.data[i * 4 + 2] = v; gim.data[i * 4 + 3] = 255; } gx.putImageData(gim, 0, 0);
    return { bw, gray: gr, angle };
  }

  // ---------- the handwriting reader (bundled, offline after first use) ----------
  const VENDOR = new URL("vendor/tesseract/", location.href).href;
  const READER_FILES = ["tesseract.min.js", "worker.min.js", "core/tesseract-core-simd-lstm.wasm.js", "core/tesseract-core-lstm.wasm.js", "lang/eng.traineddata.gz"].map((f) => VENDOR + f);
  let workerP = null, progress = { status: "", p: 0 };
  const loadScript = (src) => new Promise((res, rej) => { if (window.Tesseract) return res(); const s = document.createElement("script"); s.integrity = "sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F"; /* official tesseract.js 5.1.1 only */ s.src = src; s.onload = res; s.onerror = () => rej(new Error("load")); document.head.append(s); });
  const limit = (p, ms, msg) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);
  function reader() {
    if (api.reader) return api.reader(); // KELSON brings its own text reader
    return (workerP ??= limit((async () => {
      await loadScript(VENDOR + "tesseract.min.js");
      const w = await window.Tesseract.createWorker("eng", 1, { workerPath: VENDOR + "worker.min.js", corePath: VENDOR + "core", langPath: VENDOR + "lang", gzip: true,
        logger: (m) => { progress = { status: m.status || "", p: m.progress || 0 }; showProgress(); } });
      await w.setParameters({ tessedit_pageseg_mode: "6", preserve_interword_spaces: "1" });
      store.set("kwscan-reader-ready", true); renderCam();
      return w;
    })(), 180000, "load").catch((e) => { workerP = null; throw e; }));
  }
  // ---------- the second reader, for handwriting only: TrOCR small (MIT, Microsoft), one written line at a time ----------
  // Printed pages (bills, receipts, books) are read by the text reader above. Handwritten pages are ALSO read line by
  // line by this handwriting model, and each line keeps the reading that best fits a real product. Optional: a one-time
  // download (~90 MB: the library from this site, the model from Hugging Face), then it works offline. Photos never leave the phone.
  const HW_LIB = new URL("vendor/hw/", location.href).href, HW_MODEL = "Xenova/trocr-small-handwritten", HW_REV = "02bea33ca09a70e2e2d91140a7e6e1a729606a5b";
  const HW_READY = "kwscan-hw-ready"; let hwP = null, hwProg = 0;
  function hwReader(download) {
    if (HEADLESS || (!download && !store.get(HW_READY, false))) return null;
    return (hwP ??= (async () => {
      const T = await import(HW_LIB + "transformers.min.js");
      T.env.allowLocalModels = false; T.env.useBrowserCache = true; T.env.backends.onnx.wasm.wasmPaths = HW_LIB;
      const seen = {}; const ocr = await T.pipeline("image-to-text", HW_MODEL, { dtype: "q8", revision: HW_REV, progress_callback: (x) => {
        if (x.status === "progress" && x.total) { seen[x.file] = [x.loaded, x.total]; const v = Object.values(seen); hwProg = Math.round((100 * v.reduce((a, q) => a + q[0], 0)) / v.reduce((a, q) => a + q[1], 0)); renderCam(); } } });
      try { const c = await caches.open("kwscan-reader-v1"); for (const f of ["transformers.min.js", "ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"]) if (!(await c.match(HW_LIB + f))) await c.add(HW_LIB + f); } catch { /* the browser keeps them anyway */ }
      store.set(HW_READY, true); hwProg = 100; renderCam(); return ocr;
    })().catch((e) => { hwP = null; hwProg = 0; store.set(HW_READY, false); renderCam(); throw e; }));
  }
  /** Read each written line again with the handwriting model. The line is cut out using the word boxes the text
   *  reader found (the quantity column at the far right is left out), so the model sees exactly one line. */
  async function hwLines(ocr, bw, groups) {
    const todo = groups.map((g) => ({ g, l: [...g.lines].filter((x) => x.words?.some((w) => w.b)).sort((p, q) => q.conf - p.conf)[0] }))
      .filter(({ l }) => l && l.conf >= 25 && (String(l.text).match(/[a-z]/gi) || []).length >= 4); // logos, smudges, page edges: skipped
    const c = document.createElement("canvas"), cx = c.getContext("2d"); let i = 0;
    for (const { g, l } of todo) {
      i++; readPass = ` (handwriting ${i}/${todo.length})`; showProgress();
      const ws = l.words.filter((w) => w.b).sort((p, q) => p.b.x0 - q.b.x0); if (!ws.length) continue;
      const hgt = Math.max(...ws.map((w) => w.b.y1 - w.b.y0)), last = ws.at(-1), prev = ws.at(-2);
      if (prev && String(last.t).trim().length <= 3 && last.b.x0 - prev.b.x1 > hgt * 2) ws.pop(); // the quantity column
      const pad = Math.round(hgt * 0.3) + 4, x0 = Math.max(0, Math.min(...ws.map((w) => w.b.x0)) - pad), x1 = Math.min(bw.width, Math.max(...ws.map((w) => w.b.x1)) + pad);
      const y0 = Math.max(0, Math.min(...ws.map((w) => w.b.y0)) - pad), y1 = Math.min(bw.height, Math.max(...ws.map((w) => w.b.y1)) + pad), w = x1 - x0, h = y1 - y0;
      if (w < 20 || h < 8 || w / h < 1.5) continue;
      c.width = w; c.height = h; cx.fillStyle = "#fff"; cx.fillRect(0, 0, w, h); cx.drawImage(bw, x0, y0, w, h, 0, 0, w, h);
      let text = ""; try { const out = await limit(ocr(c.toDataURL("image/png"), { num_beams: 3, max_new_tokens: 32 }), 30000, "slow"); text = String(out?.[0]?.generated_text || "").trim().replace(/[.!?]+$/, ""); } catch { continue; }
      // a made-up sentence is far longer than the line: not kept
      if (!/[a-z0-9]{2}/i.test(text) || text.split(/\s+/).length > Math.max(6, String(l.text).trim().split(/\s+/).length * 2)) continue;
      // the quantity column stays with the text reader's line: the handwriting reading gets the same quantity text at the end
      const q = String(l.text).trim().match(/\s(\S{1,3})$/); const full = q && !text.endsWith(q[1]) && ws.length < l.words.length ? text + "   " + q[1] : text;
      g.lines.push({ text: full, conf: 45, y: l.y, h: l.h, x1: l.x1, words: [], hw2: true });
    }
  }
  /** KELSON AI on this phone (the Android app's on-device model), or null: the browser, the scanner site and tests have none. */
  const aiReader = () => { try { return window.kwAI?.ready?.() ? window.kwAI : null; } catch { return null; } };
  const AI_PAGE = "This is a photo of a page from a store's notebook. If there are handwritten lines listing products, copy each one exactly as written, one per output line, in the form: <product as written> | <quantity or amount, or - if none>. Do not add anything that is not written. If there is no handwritten list, answer only: NONE";
  /** KELSON AI reads the whole page photo: [{ text, name, qty }] in page order, or [] when it sees no written list. */
  async function aiRead(ai, img) {
    const c = document.createElement("canvas"), k = Math.min(1, 1600 / Math.max(img.width, img.height));
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const out = await ai.ask({ user: AI_PAGE, image: c.toDataURL("image/jpeg", 0.9), max: 400, timeout: 240000 });
    if (!out || /^\s*NONE\b/i.test(out)) return [];
    return out.split("\n").map((t) => t.replace(/^\s*[-*•]\s+/, "").trim()).filter((t) => /[a-z]{2}/i.test(t)).slice(0, 60).map((t) => {
      const [name, q] = t.split("|").map((x) => x.trim()), qty = q && /^\d{1,3}$/.test(q) ? Number(q) : null;
      return { name, qty, text: q && q !== "-" && /\d/.test(q) ? `${name}   ${q}` : name }; });
  }
  /** ADD KELSON AI's lines as candidates to the text reader's line groups, in page order: a line goes to the group
   *  whose number-column quantity is the same and whose words read alike (best monotonic pairing); a line the text
   *  reader missed becomes a new group between its neighbours. Nothing the text reader read is changed. */
  function aiPlace(lines, groups) {
    const bi = (t) => { const s0 = " " + String(t).toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim() + " ", m = new Map(); for (let i = 0; i < s0.length - 1; i++) { const b = s0.slice(i, i + 2); m.set(b, (m.get(b) || 0) + 1); } return m; };
    const dice = (a, b) => { let x = 0, na = 0, nb = 0; for (const v of a.values()) na += v; for (const v of b.values()) nb += v; for (const [k2, v] of a) x += Math.min(v, b.get(k2) || 0); return na + nb ? (2 * x) / (na + nb) : 0; };
    const A = lines.map((l) => ({ ...l, b: bi(l.name) })), G = groups, n = A.length, m = G.length;
    const sc = (i, j) => { const g = G[j]; return Math.max(0, ...g.lines.map((l) => dice(A[i].b, bi(String(l.text).replace(/\s+\S{1,4}$/, ""))))) + (g.qcell ? 0.25 : 0) + (A[i].qty != null && g.qcell?.n === A[i].qty ? 0.6 : 0) - 0.5; };
    // best order-keeping pairing (each pair must score above 0.5)
    const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1)), P = Array.from({ length: n + 1 }, () => new Int8Array(m + 1));
    for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) { const s2 = sc(i - 1, j - 1), opts = [D[i - 1][j], D[i][j - 1], s2 > 0 ? D[i - 1][j - 1] + s2 : -1];
      const k2 = opts.indexOf(Math.max(...opts)); D[i][j] = opts[k2]; P[i][j] = k2; }
    const pair = new Array(n).fill(-1); for (let i = n, j = m; i > 0 && j > 0;) { if (P[i][j] === 2) { pair[i - 1] = j - 1; i--; j--; } else if (P[i][j] === 0) i--; else j--; }
    const ys = pair.filter((j) => j >= 0).map((j) => G[j].y), step = ys.length >= 2 ? (ys.at(-1) - ys[0]) / (ys.length - 1) : (G.map((g) => g.lines[0]?.h || 30).sort((a, b) => a - b)[Math.floor(m / 2)] || 30) * 1.5;
    const hOf = (g) => g?.lines[0]?.h || step / 1.5, add = [];
    A.forEach((a, i) => { const line = { text: a.text, conf: 75, words: [], ai: true };
      if (pair[i] >= 0) { const g = G[pair[i]]; g.lines.push({ ...line, y: g.y, h: hOf(g), x1: g.lines[0]?.x1 }); return; }
      let pi = i - 1; while (pi >= 0 && pair[pi] < 0) pi--; let ni = i + 1; while (ni < n && pair[ni] < 0) ni++;
      const y0 = pi >= 0 ? G[pair[pi]].y : null, y1 = ni < n ? G[pair[ni]].y : null;
      const y = y0 != null && y1 != null ? y0 + ((y1 - y0) * (i - pi)) / (ni - pi) : y0 != null ? y0 + step * (i - pi) : y1 != null ? y1 - step * (ni - i) : 100 + step * i;
      // the text reader's line sitting right where this line should be (between the same neighbours) is the same line, misread
      const used = new Set(pair.filter((j) => j >= 0)), near = G.map((g, j) => ({ g, j, d: Math.abs(g.y - y) }))
        .filter(({ g, j, d }) => !used.has(j) && !g.lines.some((l) => l.ai) && d < step * 0.6 && (y0 == null || g.y > y0) && (y1 == null || g.y < y1)).sort((a, b) => a.d - b.d)[0];
      if (near) { near.g.lines.push({ ...line, y: near.g.y, h: hOf(near.g), x1: near.g.lines[0]?.x1 }); return; }
      add.push({ y, lines: [{ ...line, y, h: step / 1.5 }] }); });
    for (const g of add) groups.push(g); groups.sort((a, b) => a.y - b.y);
    return pair.filter((j) => j >= 0).length;
  }
  /** Keep the reader's files on this phone so the Logbook works without internet next time. */
  async function keepOffline() {
    if (!("caches" in window)) return;
    try { const c = await caches.open("kwscan-reader-v1"); /* kept across app updates (see sw.js) */ for (const u of READER_FILES) if (!(await c.match(u))) await c.add(u); store.set("kwscan-reader-offline", true); renderCam(); } catch { /* offline now: try again next time */ }
  }

  // ---------- UI ----------
  const camUi = el("div", { class: "lb-cam", id: "lbCam", hidden: true },
    el("div", { class: "lb-frame", "aria-hidden": "true" }, el("i"), el("i"), el("i"), el("i")),
    el("p", { class: "lb-tip", id: "lbTip", text: "Fit the whole page in the frame · good light · hold steady" }),
    el("div", { class: "lb-ctl" },
      el("label", { class: "lb-side", role: "button", tabindex: "0" }, el("input", { type: "file", accept: "image/*", id: "lbFile", hidden: true }), el("span", { "aria-hidden": "true", text: "🖼" }), "Gallery"),
      el("button", { type: "button", class: "lb-shot", id: "lbShot", "aria-label": "Take the photo of the page" }),
      el("button", { type: "button", class: "lb-side", id: "lbPendBtn" }, el("span", { "aria-hidden": "true", text: "⇪" }), el("span", { id: "lbPendTxt", text: "Waiting" }))),
    el("div", { class: "lb-state", id: "lbState" }),
    el("button", { type: "button", class: "btn sm", id: "lbHwBtn", hidden: true, onclick: () => { if (hwP) return; if (!confirm("Download the handwriting reader?\n\nAbout 90 MB, once — best on Wi-Fi. After that it reads handwritten pages better, also with no internet. Photos never leave this phone.")) return; hwReader(true)?.then(() => toast("✓ Handwriting reader ready — handwritten pages are now read twice")).catch(() => toast("The download stopped — try again on Wi-Fi")); renderCam(); } }));
  if (!HEADLESS) $("scan").append(camUi);
  const sheet = el("section", { id: "lbSheet", class: "sheet", hidden: true, "aria-labelledby": "lbTitle" });
  if (!HEADLESS) document.body.append(sheet);

  function renderCam() {
    if (!$("lbState")) return;
    const n = products().length, pend = store.get(PEND_KEY, []);
    $("lbState").textContent = [store.get("kwscan-reader-offline", false) ? "✓ Reader saved on this phone (works offline)" : "Reader: downloads once (~7 MB), then works offline",
      n ? `✓ ${n} of your products known` : "Open the scanner from KELSON once so it knows your products"].join(" · ");
    $("lbPendBtn").hidden = !pend.length; $("lbPendTxt").textContent = `${pend.length} waiting`;
    const hb = $("lbHwBtn"); if (hb) { const ready = store.get(HW_READY, false) && (!hwP || hwProg >= 100);
      hb.hidden = false; hb.disabled = !!hwP && hwProg < 100; hb.textContent = ready ? "✍ Handwriting reader: on ✓" : hwP ? `✍ Downloading the handwriting reader… ${hwProg}%` : "✍ Better handwriting reader (~90 MB, once)"; }
  }
  let readPass = "";
  function showProgress() { if (api.onProgress) return api.onProgress(progress, readPass); const s = $("lbProg"); if (s) s.textContent = progress.status === "recognizing text" ? `Reading the page${readPass}… ${Math.round(progress.p * 100)}%` : progress.status ? `Getting the reader ready (first time only, needs internet)… ${Math.round(progress.p * 100)}%` : "Reading the page…"; }
  window.__kwLogbook = { shown(on) { camUi.hidden = !on; if (on) { renderCam(); keepOffline(); } } };
  if (document.body.classList.contains("logbook")) window.__kwLogbook.shown(true);

  async function grabPhoto() {
    const v = api.video, t = api.track;
    // full camera resolution when the phone allows it (sharper handwriting), else the current video frame
    try { if (t && "ImageCapture" in window) { const blob = await new window.ImageCapture(t).takePhoto(); return await createImageBitmap(blob); } } catch { /* fall back */ }
    if (!v?.videoWidth) throw new Error("camera");
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext("2d").drawImage(v, 0, 0); return c;
  }
  if (!HEADLESS) $("lbShot").onclick = async () => { try { api.chirp(); const img = await grabPhoto(); readPage(img); } catch { toast("The camera isn't ready — try again, or use Gallery"); } };
  if (!HEADLESS) $("lbFile").onchange = async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { readPage(await createImageBitmap(f)); } catch { toast("That photo couldn't be opened"); } };
  if (!HEADLESS) $("lbPendBtn").onclick = showPending;

  // ---------- what kind of page is it? ----------
  const KINDS = [
    ["sale", "🛒", "Sales", "Benta · transactions"], ["stock", "📦", "Stock-in", "Add to inventory"], ["bill", "🧾", "Bills", "To pay · due date"],
    ["expense", "💸", "Expenses", "Gastos · already paid"], ["credit", "📒", "Credit / utang", "Who owes how much"],
  ];
  const kindName = (k) => (KINDS.find((x) => x[0] === k) || KINDS[0])[2];
  const MONEY = new Set(["bill", "expense", "credit"]);
  const CATS = [["stock", "Paninda (stock)"], ["power", "Kuryente"], ["water", "Tubig"], ["rent", "Upa · Rent"], ["transport", "Pamasahe"], ["load", "Load / Internet"], ["supplies", "Supplies"], ["salary", "Sahod"], ["other", "Other"]];
  const CAT_WORDS = [["power", "kuryente meralco electric ilaw veco"], ["water", "tubig water maynilad nawasa"], ["rent", "upa rent renta"],
    ["transport", "pamasahe gasolina gas diesel jeep tricycle grab transport fare"], ["load", "load internet wifi globe smart pldt converge dito"],
    ["salary", "sahod sweldo salary tauhan helper"], ["supplies", "plastic supot bag bags tissue supplies resibo"], ["stock", "paninda supplier stock puregold palengke grocery"]].map(([k, w]) => [k, w.split(" ")]);
  /** Category from the words, forgiving handwriting misreads ("Pamasabe" → transport, "lead" → load). */
  function guessCat(t) {
    const ws = fold(t).split(" ").filter((w) => w.length >= 3);
    for (const [k, keys] of CAT_WORDS) for (const w of ws) for (const key of keys) if (w === key || (key.length >= 4 && w.length >= 4 && lev(w, key) <= (key.length >= 7 ? 2 : 1))) return k;
    return "other";
  }
  const HEADINGS = ["gastos", "bayarin", "utang", "benta", "bills", "expenses", "credit", "listahan", "inventory", "paninda", "sales"];
  const isHeadingWord = (w) => { const f = fold(w); return f.length >= 4 && HEADINGS.some((h) => f === h || (h.length >= 5 && lev(f, h) <= 1)); };
  const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  /** A due date written on the line: "12/5", "Dec 5", "Disyembre 5" → YYYY-MM-DD (this year, or next year if it's long past). */
  function dueOf(raw, base) {
    let mo = null, dy = null; const m1 = raw.match(/\b(\d{1,2})[\/.-](\d{1,2})(?:[\/.-]\d{2,4})?\b/);
    if (m1) { mo = +m1[1]; dy = +m1[2]; }
    else { const m2 = fold(raw).match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|enero|pebrero|marso|abril|mayo|hunyo|hulyo|agosto|setyembre|oktubre|nobyembre|disyembre)[a-z]*\s+(\d{1,2})\b/);
      if (m2) { const tl = ["enero", "pebrero", "marso", "abril", "mayo", "hunyo", "hulyo", "agosto", "setyembre", "oktubre", "nobyembre", "disyembre"]; mo = (MONTHS.indexOf(m2[1].slice(0, 3)) + 1) || tl.indexOf(m2[1]) + 1; dy = +m2[2]; } }
    if (!(mo >= 1 && mo <= 12 && dy >= 1 && dy <= 31)) return null;
    const b = new Date(base + "T12:00:00"); let y = b.getFullYear(); const d = new Date(y, mo - 1, dy);
    if (b - d > 1000 * 60 * 60 * 24 * 180) y++;
    return `${y}-${String(mo).padStart(2, "0")}-${String(dy).padStart(2, "0")}`;
  }
  /** A money line (bill, expense, credit): words → description / customer, last number → amount. */
  function parseMoney(text, conf, kind) {
    const raw = String(text || "").trim();
    const noDates = raw.replace(/\b\d{1,2}[\/.-]\d{1,3}([\/.-]\d{2,4})?\b/g, " ")
      .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|enero|pebrero|marso|abril|mayo|hunyo|hulyo|agosto|setyembre|oktubre|nobyembre|disyembre)[a-z]*\.?\s*\d{1,2}[a-z]*\b/gi, " "); // dates aren't amounts
    const toks = noDates.replace(/^[^A-Za-z0-9₱]+/, "").replace(/[,;:=]/g, " ").replace(/([A-Za-z]{3,})(\d+)\b/g, "$1 $2").split(/\s+/).filter(Boolean);
    const nums = [], words = [];
    for (const t of toks) { const n = asNumber(t); if (n != null) nums.push(n); else if (/[A-Za-z0-9]/.test(t) && !IGNORE.has(fold(t)) && !/^(due|bayad|hanggang|sa|until)$/i.test(t)) words.push(t.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "")); }
    // an amount written so it looks like letters ("so" for 50, "lOO" for 100) when the line has no other number
    if (!nums.length && words.length >= 2) { const lw = words[words.length - 1]; if (lw.length >= 2 && lw.length <= 4 && [...lw.toLowerCase()].every((c) => c in DIGITISH || /\d/.test(c))) { nums.push(Number([...lw.toLowerCase()].map((c) => DIGITISH[c] ?? c).join(""))); words.pop(); } }
    const desc = words.join(" ").replace(/\s+/g, " ").trim(), amount = nums.length ? nums[nums.length - 1] : null;
    const looksTotal = TOTAL_WORDS.test(raw) || words.some((w) => { const f = fold(w); return f.length >= 3 && lev(f, "total") <= 1; });
    const header = looksTotal || ((DATE_WORDS.test(raw) || words.some(isHeadingWord)) && amount == null) || !/[a-z]/i.test(desc);
    const row = { raw, desc, amount, conf: Math.round(conf ?? 0), header, isTotal: looksTotal && amount != null };
    if (kind === "credit") { const c = custMatch(desc); row.cid = c?.id || ""; row.cname = desc; }
    else { row.cat = guessCat(desc); if (kind === "bill") row.due = dueOf(raw, page?.date || today()); }
    return row;
  }
  const customers = () => catalog?.customers || [];
  function custMatch(name) {
    const n = fold(name); if (n.length < 2) return null; let best = null;
    for (const c of customers()) { const cn = fold(c.name), sc = cn === n ? 1 : Math.max(dice(n, cn), cn.split(" ")[0] === n.split(" ")[0] && n.split(" ")[0].length >= 3 ? 0.75 : 0); if (!best || sc > best.sc) best = { c, sc }; }
    return best && best.sc >= 0.6 ? best.c : null;
  }

  /** Known products (GS1 barcodes, kept with the app): when a line fits nothing in the store, its real product name
   *  comes from here — the spelling is checked against products that exist, not guessed. */
  let gs1P = null;
  // letters folded into look-alike groups for the quick pre-check (a/o/e/u/d…, n/u/h/m/r…, l/i/t/f/j…, s/5)
  const SHAPE = (() => { const m = {}; for (const [k, g] of [["a", "aoeuqdc0"], ["n", "nhmrw"], ["l", "litfj1k"], ["s", "s5z2"], ["b", "b68g9y"], ["p", "p"], ["v", "v"], ["x", "x"], ["3", "37"], ["4", "4"]]) for (const c of g) m[c] = k; return m; })();
  const shapeKey = (t) => String(t).replace(/[a-z0-9]/g, (c) => SHAPE[c] || c);
  function gs1Names() {
    const cc = catalog?.country === "ID" ? "id" : "ph";
    return (gs1P ??= (api.gs1Json ? api.gs1Json(cc) : fetch("app/gs1/" + cc + ".json").then((r) => r.json())).then((j) => {
      const out = [], seen = new Set();
      for (const [code, v] of Object.entries(j?.p || {})) {
        const [nm, brand, size] = String(v).split("|"); if (!nm) continue;
        const name = (brand && !fold(nm).startsWith(fold(brand)) ? brand + " " : "") + nm + (size && !fold(nm).includes(fold(size)) ? " " + size : "");
        const key = fold(name); if (seen.has(key) || key.split(" ").filter((w) => /[a-z]{3}/.test(w)).length < 2) continue; seen.add(key); // "test", one-word entries: not trusted
        const b = fold(brand || "").split(" ")[0] || key.split(" ")[0];
        // the store's own country first: a product with another country's barcode (899 Indonesia, 885 Thailand, 84 Spain…)
        // or with no brand ranks lower, so a Philippine store sees Philippine products first (and the same for Indonesia)
        const home = cc === "id" ? /^899/ : /^(480|0)/, foreign = !home.test(code) && /^(4[5-9]|[5-9])/.test(code);
        const pen = (foreign ? 0.15 : 0) + (brand ? 0 : 0.05);
        out.push({ code, pen, name: name.replace(/\s+/g, " ").trim().slice(0, 80), f: key, b, bg: bigrams(shapeKey(key.replace(/\b\d+(\.\d+)?(g|gm|ml|l|kg|grams)?\b/g, " "))) });
      }
      return out;
    }).catch(() => { gs1P = null; return []; }));
  }
  let gs1List = [];
  /** The closest known products for one line (a quick letter-pair check first, then the look-alike score). */
  function gs1Top(text, k, brand) { // brand: search only that brand's products, with a looser letter filter (a short list)
    const n = normalize(text); if (!/[a-z]{3}/.test(n) || !gs1List.length) return [];
    const qt = n.split(" "), A = bigrams(shapeKey(n.replace(/\b\d+\b/g, " "))); let ta = 0; for (const v of A.values()) ta += v;
    const out = [];
    for (const g of brand ? gs1List.filter((x) => x.b === brand) : gs1List) {
      let m = 0, tb = 0; for (const v of g.bg.values()) tb += v; for (const [x, v] of A) m += Math.min(v, g.bg.get(x) || 0);
      if ((2 * m) / (ta + tb) < (brand ? 0.12 : 0.3)) continue;
      const sc = shapeScore(qt, g.f) * 0.92 - g.pen; if (sc >= (brand ? 0.3 : 0.4)) out.push({ g, s: sc });
    }
    return out.sort((a, b) => b.s - a.s).slice(0, k || 8);
  }
  /** Lines with no store product get a known product: the page is read as a whole — the brand most lines share
   *  counts for each line, and two lines don't take the same product when another fits nearly as well. */
  const GS1_LEARN = "kwscan-gs1-learned";
  function gs1Page(rows, groups, best) {
    const mem = store.get(GS1_LEARN, {});
    for (const r of rows) { const k = fold(r.name); if (!r.pid && mem[k]) { r.gname = mem[k].name; r.gcode = mem[k].code; r.gscore = 1; r.learned = true; } }
    // a line needs two real words (not "the", "and"…) before an outside product list is searched for it
    const STOP = new Set(["the", "and", "with", "for", "ang", "mga", "dan", "yang", "dgn", "pcs", "box"]);
    const words2 = (t) => fold(t).split(" ").filter((w) => /^[a-z]{3,}$/.test(w) && !STOP.has(w)).length >= 2;
    const open = rows.filter((r) => !(r.pid && r.score >= 0.5) && !r.learned && words2(r.name)); if (!open.length) return;
    // the page's number brand ("555" on most lines): a garbled short start on another line ("SYT", "TF") is likely the same brand
    const bc = new Map(); for (const r of rows) { const w = fold(r.name).split(" ")[0]; if (/^\d{3,}$/.test(w) && brandNums.set.has(w)) bc.set(w, (bc.get(w) || 0) + 1); }
    const pageBrand = [...bc.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
    const withBrand = (t) => { const ws = String(t).replace(/^[^A-Za-z0-9]+/, "").split(/\s+/); return pageBrand && ws.length > 1 && /^[^aeiou\d\s]{1,3}$/i.test(ws[0]) ? [t, pageBrand + " " + ws.slice(1).join(" ")] : [t]; };
    const cands = new Map(open.map((r) => { const g = groups[best.indexOf(r)], texts = [...new Set((g ? g.lines.map((l) => parseLine(l.text, l.conf, g.qcell).name) : [r.name]).flatMap(withBrand))];
      const m = new Map(); for (const t of texts) for (const x of [...gs1Top(t, 10), ...(pageBrand && t.startsWith(pageBrand + " ") ? gs1Top(t, 6, pageBrand).map((y) => ({ ...y, s: y.s + 0.12 })) : [])]) if (!m.has(x.g.code) || x.s > m.get(x.g.code).s) m.set(x.g.code, { ...x });
      return [r, [...m.values()].sort((a, b) => b.s - a.s)]; }));
    const brands = new Map(); for (const list of cands.values()) { const top = list[0]?.s || 0; for (const b of new Set(list.filter((x) => x.s >= top - 0.1).map((x) => x.g.b))) brands.set(b, (brands.get(b) || 0) + 1); }
    for (const list of cands.values()) { for (const x of list) if ((brands.get(x.g.b) || 0) >= 2) x.s += 0.06; list.sort((a, b) => b.s - a.s); }
    const base = (g) => g.f.replace(/\b\d+(\.\d+)?\s*(g|gm|ml|l|kg|grams|g)?\b/g, "").replace(/\s+/g, " ").trim(); // same product, other size
    // the three best different products are offered to tap; one is chosen by itself only when it clearly wins
    for (const [r, list] of cands) { const seen = new Set(); r.gsug = list.filter((x) => { const b = base(x.g); if (seen.has(b)) return false; seen.add(b); return true; }).slice(0, 3).map((x) => ({ name: x.g.name, code: x.g.code, s: x.s })); }
    const pairs = []; for (const [r, list] of cands) for (const x of list.slice(0, 6)) if (x.s >= 0.5) pairs.push({ r, ...x });
    pairs.sort((a, b) => b.s - a.s);
    const used = new Set(), done = new Set();
    for (const x of pairs) { if (done.has(x.r) || used.has(base(x.g))) continue; done.add(x.r); used.add(base(x.g));
      const sure = x.s >= 0.7 && (x.r.gsug[1] ? x.s - x.r.gsug[1].s >= 0.06 : true);
      if (sure && (!x.r.pid || x.s > x.r.score + 0.08)) { x.r.pid = x.r.auto = ""; x.r.gname = x.g.name; x.r.gcode = x.g.code; x.r.gscore = x.s; } }
  }
  /** The quantity column: a short mark far right of the words on a line. Read on its own as a number
   *  (digits only), and with the writer's own digits when KELSON has their handwriting sample. */
  const LOOKALIKE_DIGITS = new Set(["89", "98", "37", "73", "27", "72", "39", "93"]);
  async function qtyColumn(pg, w, cv) {
    const wr = writer(true), items = [];
    for (const g of pg.groups) {
      const l = [...g.lines].filter((x) => x.words?.length >= 2).sort((a, b) => b.conf - a.conf)[0]; if (!l) continue;
      const ws = l.words, last = ws.at(-1), prev = ws.at(-2), ch = Math.max(8, (last.b.y1 - last.b.y0) * 0.6);
      if (!last.b || !prev.b || String(last.t).length > 3 || last.b.x0 - prev.b.x1 < ch * 4) continue;
      items.push({ g, b: last.b, t: last.t });
    }
    if (items.length < 2) return; // a quantity column has more than one line
    // the same column on other lines, even when a smudge sits just before the number
    const colX = items.map((it) => it.b.x0).sort((a, b) => a - b)[Math.floor(items.length / 2)], cw = Math.max(...items.map((it) => it.b.x1 - it.b.x0));
    const ys = items.map((it) => it.g.y).sort((a, b) => a - b), step = Math.max(...ys.slice(1).map((y, i) => y - ys[i]), 20);
    for (const g of pg.groups) { if (items.some((it) => it.g === g) || g.y < ys[0] - step * 1.5 || g.y > ys.at(-1) + step * 1.5) continue; // only lines of the same list
      for (const l of g.lines) { const last = l.words?.at(-1); if (last?.b && String(last.t).length <= 3 && Math.abs(last.b.x0 - colX) < cw * 1.5) { items.push({ g, b: last.b, t: last.t, ext: true }); break; } } }
    pg.qcol = items.length;
    await w.setParameters({ tessedit_char_whitelist: "0123456789", tessedit_pageseg_mode: "8" });
    try {
      for (const it of items) {
        const pad = Math.round((it.b.y1 - it.b.y0) * 0.25), x0 = Math.max(0, it.b.x0 - pad), y0 = Math.max(0, it.b.y0 - pad), cw = Math.min(cv.width - x0, it.b.x1 - it.b.x0 + pad * 2), chh = Math.min(cv.height - y0, it.b.y1 - it.b.y0 + pad * 2);
        const c = document.createElement("canvas"); c.width = cw * 2 + 40; c.height = chh * 2 + 40; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(cv, x0, y0, cw, chh, 20, 20, cw * 2, chh * 2);
        let n = null;
        let pics = null;
        let shape = null, sure = false;
        const same = (a, b) => a.length === b.length && [...a].every((ch, i) => ch === b[i] || LOOKALIKE_DIGITS.has(ch + b[i]));
        if (window.kwPen) { const r = window.kwPen.readNumber(c, wr); pics = r?.parts || null; shape = r?.shapeText || null;
          // the writer's own digits, unless the shape plainly says it's the look-alike (their 8 read as 9, their 3 as 7)
          if (r && r.text && !r.byShape && r.score >= 0.55) { n = Number(shape && shape !== r.text && same(r.text, shape) ? shape : r.text); sure = true; } }
        if (n == null) { const { data } = await limit(w.recognize(c), 20000, "slow"); const d = String(data.text || "").replace(/\D/g, ""), ok = d && d.length <= 3 && data.confidence >= 40;
          // the shape of the writing settles the look-alikes the reader mixes up (8/9, 3/7, 2/7); otherwise the reader's answer stands
          if (shape && ok && same(d, shape)) { n = Number(shape); sure = true; }
          else if (ok) { n = Number(d); sure = true; }
          else if (shape) n = Number(shape); } // the shape alone: kept, but not trusted to mark where the list is
        if (n == null) { const one = String(it.t).toLowerCase(), t = asNumber(it.t) ?? (!it.ext && one.length === 1 && "qzsbg".includes(one) ? Number(DIGITISH[one]) : null); if (t != null && Number.isInteger(t)) n = t; } // what the line reading saw there ("q" → 9)
        if (n != null && n > 0 && n < 1000) it.g.qcell = { n, pics, soft: (!!it.ext && !pics?.length) || !sure };
      }
    } finally { await w.setParameters({ tessedit_char_whitelist: "", tessedit_pageseg_mode: "6" }); }
  }
  /** Whose handwriting: the person picked in KELSON (in the link), else the only one saved. */
  function writer(withLearned) {
    const list = catalog?.hand || [], id = api.writerId ? api.writerId() : new URLSearchParams(location.search).get("hw");
    const w = list.find((x) => x.id === id) || (list.length === 1 ? list[0] : null);
    if (!withLearned) return w;
    // digits learned from this phone's own corrections are added (also when there is no handwriting sample yet)
    const L = store.get(HAND_LEARN_KEY, {})[w?.id || "_"] || {};
    if (!w && !Object.keys(L).length) return null;
    const g = { ...(w?.g || {}) }; for (const [ch, list2] of Object.entries(L)) g[ch] = [...(g[ch] || []), ...list2];
    return { id: w?.id || "_", name: w?.name || "", g };
  }
  const HAND_LEARN_KEY = "kwscan-hand-learned";
  /** A quantity fixed on the check screen: its digit pictures are kept as more samples of that writer's digits. */
  function learnDigits(rows) {
    const all = store.get(HAND_LEARN_KEY, {}), key = writer()?.id || "_", mine = all[key] || {}; let n = 0;
    for (const r of rows) {
      if (!r.qpics || r.skip) continue; const q = String(r.qty ?? "").trim();
      if (!/^\d{1,3}$/.test(q) || q.length !== r.qpics.length || q === String(r.qread)) continue;
      const g = window.kwPen?.pack(r.qpics.map((p, i) => ({ ch: q[i], v: p.v, ar: p.ar }))) || {};
      for (const [ch, list] of Object.entries(g)) { mine[ch] = [...(mine[ch] || []), ...list].slice(-6); n++; }
    }
    if (n) { all[key] = mine; store.set(HAND_LEARN_KEY, all); }
  }
  let page = null; // { kind, date, preview, groups, rows, total }
  async function readPage(img) {
    // a handwriting sample (A–Z and 0–10) instead of a logbook page: keep it as this writer's letters
    try {
      const hs = window.kwPen?.learnSheet(img);
      if (hs && (hs.ok || (hs.numbers >= 10 && hs.numbers <= 13 && hs.letters >= 24 && hs.letters <= 58)) && confirm(`This looks like a handwriting sample (${hs.letters} letters, ${hs.numbers} numbers found).\n\nSave it so KELSON reads this writing better? It stays on this phone.`)) {
        const all = store.get(HAND_LEARN_KEY, {}), key = writer()?.id || "_", mine = all[key] || {};
        for (const [ch, list] of Object.entries(window.kwPen.pack(hs.glyphs))) mine[ch] = [...list, ...(mine[ch] || [])].slice(0, 8);
        all[key] = mine; store.set(HAND_LEARN_KEY, all); api.beep(true);
        toast(hs.ok ? "Handwriting saved ✓ — now photograph a logbook page" : "Handwriting saved ✓ (some marks may be off — a clearer photo helps)");
        return;
      }
    } catch { /* read it as a page */ }
    const pre = new URLSearchParams(location.search).get("lbmode");
    page = { kind: null, pre: pre === "stockin" ? "stock" : KINDS.some((k) => k[0] === pre) ? pre : "sale", date: today(), preview: "", groups: null, rows: [], total: null };
    const pv = document.createElement("canvas"), k = Math.min(1, 900 / Math.max(img.width, img.height)); pv.width = Math.round(img.width * k); pv.height = Math.round(img.height * k); pv.getContext("2d").drawImage(img, 0, 0, pv.width, pv.height); page.preview = pv.toDataURL("image/jpeg", 0.7);
    // read in the background while the question is asked
    const pg = page;
    pg.readP = readGroups(pg, img);
    ask();
  }
  /** The reading itself: clean the photo, read it up to three ways, line the readings up, then read the number column. */
  function readGroups(pg, img) {
    return (async () => {
      await new Promise((r) => setTimeout(r, 30));
      const { bw, gray } = cleanPage(img); pg.bw = bw; const w = await reader();
      gs1Names().then((l) => { gs1List = l; }).catch(() => {}); // known product names, read while the page is read
      const readAs = async (cv, psm) => {
        await w.setParameters({ tessedit_pageseg_mode: psm });
        const { data } = await limit(w.recognize(cv, {}, { text: true, blocks: true }), 120000, "slow");
        const sc = 1000 / cv.height; // same scale for every reading (all copies are the same size)
        return (data.blocks || []).flatMap((b) => (b.paragraphs || []).flatMap((p) => p.lines || [])).filter((l) => String(l.text).trim())
          .map((l) => ({ text: l.text, conf: l.confidence, y: ((l.bbox.y0 + l.bbox.y1) / 2) * sc, h: (l.bbox.y1 - l.bbox.y0) * sc, x1: l.bbox.x1, words: (l.words || []).map((wd) => ({ t: wd.text, b: wd.bbox })) }));
      };
      // up to three readings, merged later line by line (by position), so a line one reading misses comes from another.
      readPass = ""; let all = await readAs(bw, "6");
      // printed text (bills, receipts) reads well the first time: many clear lines → done; handwriting gets all three looks
      const printed = all.length >= 12 && all.reduce((a2, l) => a2 + l.conf, 0) / all.length >= 70;
      const toGroups = () => { all.sort((a, b) => a.y - b.y);
        const hMed = all.map((r) => r.h).sort((a, b) => a - b)[Math.floor(all.length / 2)] || 30;
        const gs = []; for (const r of all) { const g = gs.at(-1); if (g && Math.abs(r.y - g.y) < hMed * 0.55) { g.lines.push(r); g.y = (g.y * (g.lines.length - 1) + r.y) / g.lines.length; } else gs.push({ y: r.y, lines: [r] }); }
        return gs; };
      // KELSON AI on this phone (Android app, when installed) reads the whole page; the slower 2nd and 3rd looks are
      // then skipped. Its lines are added once the number column is known. If it can't read the page, the usual looks run.
      const ai = printed ? null : aiReader();
      let aiOut = null;
      if (ai) { readPass = " (KELSON AI)"; try { aiOut = await aiRead(ai, img); } catch { aiOut = null; } }
      if (!printed && !aiOut?.length) { readPass = " (2nd look)"; all = all.concat(await readAs(gray, "6")); readPass = " (3rd look)"; all = all.concat(await readAs(gray, "4")); }
      const groups = toGroups();
      if (!printed && !aiOut?.length) { const hw = hwReader(false); if (hw) { try { await hwLines(await hw, bw, groups); } catch { /* the text reader's lines are used */ } } }
      pg.groups = groups;
      try { gs1List = await gs1Names(); } catch { /* store products only */ }
      try { readPass = " (numbers)"; await qtyColumn(pg, w, bw); } catch { /* the line text is used */ }
      if (aiOut?.length) { aiPlace(aiOut, groups); pg.ai = aiOut.length; }
    })().catch((e) => { pg.error = e?.message === "load" ? "The reader couldn't load (slow or no internet). Try again on Wi-Fi once — after that it works offline." : e?.message === "slow" ? "Reading took too long on this phone. Type the lines below, or retake the photo closer (only the part you need)." : "The page couldn't be read. Type the lines below while looking at the photo."; pg.groups = []; });
  }
  /** "What is this page?" — asked right after the photo, while it's being read. */
  function ask() {
    sheet.hidden = false;
    const t0 = Date.now(), secs = el("span", { class: "lb-secs" }), out = el("button", { type: "button", class: "btn sm", hidden: true, onclick: () => { page.groups = []; page.error = "Reading stopped. Type the lines below while looking at the photo."; page.stopped = true; if (page.kind) { buildRows(); review(); } else out.textContent = "Stopped — now choose what the page is"; } }, "Stop — I'll type it");
    const prog = el("div", { class: "lb-status", role: "status" }, el("span", { class: "spin", "aria-hidden": "true" }), el("span", { id: "lbProg", text: "Reading the page…" }), secs, out);
    const tick = setInterval(() => { if (page.groups || !document.body.contains(prog)) { clearInterval(tick); return; } const n = Math.round((Date.now() - t0) / 1000); secs.textContent = ` · ${n}s`; if (n >= 25) out.hidden = false; }, 1000);
    page.readP.then(() => { clearInterval(tick); prog.replaceChildren(el("span", { text: page.error ? "⚠ " + page.error : "✓ Page read — choose what it is" })); });
    sheet.replaceChildren(el("header", { class: "bar" }, el("button", { class: "icon", type: "button", "aria-label": "Back", onclick: () => { sheet.hidden = true; }, text: "←" }), el("b", { id: "lbTitle", text: "What is this page?" }), el("span")),
      el("div", { class: "sheet-body" },
        el("div", { class: "lb-ask-top" }, el("img", { src: page.preview, alt: "Photo of the page", class: "lb-thumb" }), prog),
        el("div", { class: "lb-kinds", role: "radiogroup", "aria-label": "What is this page?" }, KINDS.map(([k, ic, name, sub]) =>
          el("button", { type: "button", role: "radio", class: "lb-kind" + (k === page.pre ? " pre" : ""), id: "lbKind-" + k, "aria-checked": "false", onclick: () => choose(k) },
            el("span", { class: "ki", "aria-hidden": "true", text: ic }), el("span", { class: "kn", text: name }), el("span", { class: "ks", text: sub }))))));
  }
  async function choose(kind) {
    page.kind = kind;
    document.querySelectorAll(".lb-kind").forEach((b) => b.setAttribute("aria-checked", String(b.id === "lbKind-" + kind)));
    await Promise.race([page.readP, new Promise((r) => { const iv = setInterval(() => { if (page.stopped) { clearInterval(iv); r(); } }, 300); })]);
    if (page.kind !== kind) return;
    buildRows(); api.beep(true);
    if (page.printed || page.error) review(); else textStep();
  }
  /** Step 1 of 2: what KELSON read, as plain words, next to the photo. The owner fixes the words first (typing or
   *  voice); then the products are found from the fixed words. Fixes teach KELSON this handwriting. */
  const lineText = (r) => (MONEY.has(page.kind) ? String(r.raw || "").replace(/\s+·\s+/g, " ").trim()
    : [r.qty != null ? r.qty : "", r.name || "", r.amount != null ? r.amount : ""].join(" ").replace(/\s*·\s*/g, " ").replace(/\s+/g, " ").trim());
  function textStep() {
    const read = page.rows.filter((r) => (r.name || r.desc || r.raw || "").trim()).map(lineText).filter(Boolean);
    const money = MONEY.has(page.kind);
    const ta = el("textarea", { id: "lbWords", rows: Math.min(14, Math.max(4, read.length + 1)), spellcheck: "false", "aria-label": "The lines KELSON read — fix the words",
      style: "width:100%;font:16px/1.55 ui-monospace,monospace;padding:10px;border-radius:10px",
      placeholder: money ? "One line each: name and amount\nCoke mismo 40" : "One line each: quantity, product, price (price is optional)\n4 555 spanish sardines 155g\n2 coke mismo 40" });
    ta.value = read.join("\n");
    let zoom = false; const img = el("img", { src: page.preview, alt: "Photo of the page — tap to zoom", style: "width:100%;display:block;border-radius:10px;cursor:zoom-in", onclick: () => { zoom = !zoom; img.style.width = zoom ? "230%" : "100%"; img.style.cursor = zoom ? "zoom-out" : "zoom-in"; } });
    const mic = SR ? el("button", { type: "button", class: "btn", id: "lbWordsSay", onclick: () => {
      try { const r = new SR(); r.lang = /ID/.test(page.country || "") ? "id-ID" : "fil-PH"; r.interimResults = false; r.continuous = false; mic.textContent = "🎙 Listening… say one line";
        r.onresult = (e) => { const t = [...e.results].map((x) => x[0].transcript).join(" ").trim(); if (t) ta.value = (ta.value.trim() ? ta.value.trim() + "\n" : "") + t; };
        r.onend = () => { mic.textContent = "🎤 Say a line"; }; r.onerror = () => { mic.textContent = "🎤 Say a line"; toast("Voice isn't available here — type the line instead"); }; r.start(); } catch { toast("Voice isn't available here — type the line instead"); } } }, "🎤 Say a line") : null;
    const next = el("button", { type: "button", class: "btn primary big", id: "lbWordsNext", style: "width:100%", onclick: () => {
      const lines = ta.value.split(/\n+/).map((x) => x.trim()).filter(Boolean); if (!lines.length) return toast("Type or say at least one line");
      const changed = lines.join("\n") !== read.join("\n");
      if (changed) {
        page.rows = lines.map((t) => { const r = money ? parseMoney(t, 95, page.kind) : parseLine(t, 95); r.raw = t; r.typed = true; return r; }).filter((r) => !r.header || money);
        if (!money) gs1Page(page.rows, [], []);
        if (money && page.total != null) fixByTotal(page.rows, page.total);
        if (!page.rows.length) page.rows.push(blankRow());
        const n = learnHandwriting(lines); if (n) toast(`KELSON learned your handwriting for ${n} line(s)`);
      }
      review(); } }, "Next: find products →");
    sheet.replaceChildren(el("header", { class: "bar" }, el("button", { class: "icon", type: "button", "aria-label": "Back", onclick: () => ask(), text: "←" }), el("b", { id: "lbTitle", text: "Step 1 of 2 · Check the words" }), el("span")),
      el("div", { class: "sheet-body", style: "display:grid;gap:12px" },
        el("div", { style: "max-height:42vh;overflow:auto;border-radius:10px" }, img),
        el("p", { class: "small", style: "margin:0", text: read.length ? `KELSON read ${read.length} line(s). Fix any wrong words so they match the photo — ${money ? "name, then amount" : "quantity first, then the product (and price if written)"}. Then KELSON finds the products.` : "KELSON couldn't read the words. Type or say each line, looking at the photo." }),
        ta,
        el("div", { class: "row", style: "gap:8px;flex-wrap:wrap" }, mic, el("button", { type: "button", class: "btn", id: "lbWordsSkip", onclick: () => review() }, "Words look right — skip")),
        next));
  }
  /** Interpret the merged readings for the chosen kind: each line keeps its best reading. */
  function buildRows() {
    const kind = page.kind, groups = page.groups || [];
    // a KELSON AI line carries its own quantity (read from the whole photo): a sure number-column reading still wins, a soft one doesn't
    const parse = (l, g) => { if (MONEY.has(kind)) return parseMoney(l.text, l.conf, kind);
      const r = parseLine(l.text, l.conf, l.ai && g.qcell?.soft ? null : kind === "stock" || (g.qcell && g.qcell.n <= 12) ? g.qcell : null);
      if (l.ai) { r.ai = true; if (/\s\d{1,3}$/.test(l.text)) r.hasNum = true; } return r; };
    const rank = MONEY.has(kind) ? (r) => (r.amount != null ? 2 : 0) + ((r.desc || "").length >= 3 ? 1 : 0) + (r.cid ? 1 : 0) + r.conf / 200
      : (r) => (r.pid ? 2 + r.score : 0) + (r.amount != null ? 0.3 : 0) + (r.note === "mismatch" ? -0.5 : 0) + r.conf / 200;
    const best = groups.map((g) => { const c = g.lines.map((l) => parse(l, g)), items = c.filter((r) => !r.header), pool = items.length >= c.length / 2 ? items : c; return pool.sort((a, b) => rank(b) - rank(a))[0]; }).filter(Boolean);
    page.total = best.filter((r) => r.isTotal).map((r) => r.amount).pop() ?? null;
    const letters = (t) => (String(t || "").match(/[a-z]/gi) || []).length;
    // smudges and stray marks are dropped
    page.rows = MONEY.has(kind) ? best.filter((r) => !r.header && (r.cid || (r.amount != null && letters(r.desc) >= 2) || (letters(r.desc) >= 4 && r.conf >= 45)))
      : best.filter((r) => !r.header && (r.pid || r.qcell || (letters(r.name) >= 4 && r.conf >= 45)));
    // the written list is one block of lines: smudges, the page's printed logo or things around the notebook,
    // read far above or below it, are left out
    const yOf = (r) => groups[best.indexOf(r)]?.y, anchors = page.rows.filter((r) => (r.qcell && !r.qsoft) || r.conf >= 40).map(yOf).filter((y) => y != null);
    if (anchors.length >= 2) { const hMed = 1000 / Math.max(10, groups.length * 3), lo = Math.min(...anchors), hi = Math.max(...anchors), gap = Math.max(40, (hi - lo) / Math.max(1, anchors.length - 1) * 1.6);
      page.rows = page.rows.filter((r) => { const y = yOf(r); return y == null || (y >= lo - gap && y <= hi + gap); }); void hMed; }
    // the list is one block of lines: a separate cluster of faint lines far from it (a shadow, the page's logo, the shirt
    // under the notebook) is not part of it. A cluster with any clear line (or a KELSON AI / learned line), or whose
    // lines read fairly clearly on average (a list continued lower down), is kept.
    if (!MONEY.has(kind) && page.rows.length >= 4) {
      const ys = page.rows.map((r) => ({ r, y: yOf(r) })).filter((o) => o.y != null).sort((a, b) => a.y - b.y);
      if (ys.length >= 4) {
        const gaps = ys.slice(1).map((o, i) => o.y - ys[i].y), med = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)] || 30;
        const blocks = [[ys[0]]]; ys.slice(1).forEach((o, i) => { if (gaps[i] > Math.max(120, med * 4)) blocks.push([o]); else blocks.at(-1).push(o); });
        if (blocks.length > 1) { const strong = (o) => !!(o.r.ai || o.r.learned) || o.r.conf >= 50, faint = (b) => b.reduce((t, o) => t + o.r.conf, 0) / b.length < 35;
          // the list starts at the top: the first cluster with two clearly read lines; a faint cluster away from it is dropped
          const main = blocks.find((b) => b.filter((o) => strong(o) || o.r.conf >= 40).length >= 2);
          const drop = new Set(main ? blocks.filter((b) => b !== main && !b.some(strong) && faint(b)).flat().map((o) => o.r) : []);
          if (drop.size) page.rows = page.rows.filter((r) => !drop.has(r)); } } }
    // where the item lines carry numbers, a line with no number and only a loose match is a heading or a smudge
    if (!MONEY.has(kind) && page.rows.filter((r) => r.hasNum).length >= 2) page.rows = page.rows.filter((r) => r.hasNum || r.learned || r.score >= 0.6);
    if (!MONEY.has(kind)) assignPage(page.rows, groups, best);
    // a faint, garbled read that only loosely fits a product is a smudge or a crossed-out line
    if (!MONEY.has(kind) && products().length) page.rows = page.rows.filter((r) => r.learned || r.conf >= 30 || (r.score || 0) >= 0.6 || (r.qcell && !r.qsoft && !r.qcell.soft && (r.score || 0) >= 0.5));
    if (!MONEY.has(kind)) gs1Page(page.rows, groups, best);
    if (!MONEY.has(kind)) page.rows = page.rows.filter((r) => r.learned || letters(r.name) >= 4 || (r.pid && r.score >= 0.7)); // "Ce A": a smudge, not an item
    // KELSON AI read the list: a faint text-reader line it didn't confirm is a smudge or text around the notebook
    if (!MONEY.has(kind) && page.rows.filter((r) => r.ai).length >= 2) page.rows = page.rows.filter((r) => r.ai || r.learned || r.conf >= 60 || (r.pid && r.score >= 0.7));
    // when most lines found a product, a faint line that fits nothing is a smudge, not a new item
    if (!MONEY.has(kind) && page.rows.filter((r) => r.pid).length >= 3) page.rows = page.rows.filter((r) => r.pid || r.gname || r.learned || r.conf >= 40 || r.gsug?.length);
    if (MONEY.has(kind) && page.total != null) fixByTotal(page.rows, page.total);
    page.printed = null;
    if (kind === "bill") { const pb = printedBill(groups); if (pb) { page.printed = pb; page.total = null; page.rows = [{ raw: `${pb.name || "Bill"} · amount due ${pb.amount.toFixed(2)}${pb.due ? " · due " + pb.due : ""}`, desc: pb.name || "Bill", amount: pb.amount, cat: pb.cat, due: pb.due || page.date, conf: 90 }]; } }
    try { page.fromMem = fromMemory(); } catch { page.fromMem = 0; }
    if (!page.rows.length) page.rows.push(blankRow());
  }
  /** One page usually lists each product once: lines are matched best-first, so two lines that look alike
   *  ("555 Tuna …") don't both take the same product when another fits the second one nearly as well. */
  function assignPage(rows, groups, best) {
    const open = rows.filter((r) => !r.learned && r.score < 0.97);
    if (open.length < 2 || !products().length) return;
    const fit = new Map(open.map((r) => { const g = groups[best.indexOf(r)]; const texts = g ? g.lines.map((l) => parseLine(l.text, l.conf, g.qcell).name) : [r.name];
      const m = new Map(); for (const t of texts) for (const { p, s } of scoresFor(t)) if (!m.has(p.id) || s > m.get(p.id).s) m.set(p.id, { p, s }); return [r, [...m.values()].sort((a, b) => b.s - a.s)]; }));
    // lines on one page are often the same brand ("555 …"): a close call goes to the brand the other lines have
    const brand = (p) => fold(p.name).split(" ")[0], seen = new Map();
    for (const list of fit.values()) if (list[0]) seen.set(brand(list[0].p), (seen.get(brand(list[0].p)) || 0) + 1);
    // …and often the same product line ("555 Tuna Adobo", "555 Tuna Caldereta"): a near tie goes to the line its neighbours have
    const line = (p) => fold(p.name).split(" ").slice(0, 2).join(" "), seenL = new Map();
    for (const list of fit.values()) if (list[0]) seenL.set(line(list[0].p), (seenL.get(line(list[0].p)) || 0) + 1);
    for (const [r, list] of fit) { const own = list[0] ? line(list[0].p) : "";
      for (const x of list) { if ((seen.get(brand(x.p)) || 0) >= 2) x.s += 0.03; if ((seenL.get(line(x.p)) || 0) - (line(x.p) === own ? 1 : 0) >= 2) x.s += 0.03; }
      list.sort((a, b) => b.s - a.s); void r; }
    // a line may fall back to its 2nd or 3rd guess, never to a far-off product just because it is still free
    const pairs = []; for (const [r, list] of fit) for (const x of list.slice(0, 6)) if (x.s >= (x === list[0] ? 0.45 : 0.5) && x.s >= list[0].s - 0.06) pairs.push({ r, ...x });
    pairs.sort((a, b) => b.s - a.s);
    const usedP = new Set(), doneR = new Set();
    for (const x of pairs) { if (doneR.has(x.r) || usedP.has(x.p.id)) continue; doneR.add(x.r); usedP.add(x.p.id);
      if (x.r.pid !== x.p.id) { x.r.pid = x.r.auto = x.p.id; x.r.score = x.s; } }
    // a line whose products were all taken keeps its own best guess only when that guess is strong;
    // a loose one is dropped rather than doubling another line's product or taking a far-off one
    for (const [r, list] of fit) if (!doneR.has(r)) { const top = list[0];
      if (top && top.s >= (usedP.has(top.p.id) ? 0.62 : 0.55)) { r.pid = r.auto = top.p.id; r.score = top.s; } else if (r.pid) { r.pid = r.auto = ""; r.score = 0; } }
  }
  /** A printed bill (Meralco, water, phone/internet…): one bill — the biller, the amount due and the due date — instead of every line on it. */
  // [name, category, other ways it's written on the bill]
  const BILLERS = [["Meralco", "power", ["manila electric"]], ["VECO", "power", ["visayan electric"]], ["Davao Light", "power", ["davao light and power"]], ["Maynilad", "water", ["maynilad water"]],
    ["Manila Water", "water", []], ["PrimeWater", "water", ["prime water"]], ["Laguna Water", "water", []], ["PLDT", "load", ["philippine long distance"]], ["Globe", "load", ["globe telecom", "globe at home"]],
    ["Smart", "load", ["smart communications"]], ["Converge", "load", ["converge ict"]], ["DITO", "load", ["dito telecommunity"]], ["Sky", "load", ["sky cable", "skycable"]], ["Cignal", "load", []]];
  const MONTH_RE = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
  function moneyIn(t) { // amounts with centavos ("6,216.45", "P 6 216.45") — account numbers and dates have none
    const out = []; const re = /(?:₱|php|p)?\s*(\d{1,3}(?:[,\s]\d{3})+|\d+)\.(\d{2})\b/gi; let m;
    while ((m = re.exec(t))) out.push(Number(m[1].replace(/[,\s]/g, "") + "." + m[2]));
    return out;
  }
  function dateIn(t) {
    const f = t.toLowerCase(); let m;
    if ((m = f.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) return `${m[1]}-${m[2]}-${m[3]}`;
    if ((m = f.match(new RegExp("\\b" + MONTH_RE + "\\.?\\s*(\\d{1,2}),?\\s*(\\d{4})")))) return `${m[3]}-${String(MONTHS.indexOf(m[1].slice(0, 3)) + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
    if ((m = f.match(new RegExp("\\b(\\d{1,2})\\s*" + MONTH_RE + "\\.?,?\\s*(\\d{4})")))) return `${m[3]}-${String(MONTHS.indexOf(m[2].slice(0, 3)) + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    if ((m = f.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/))) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
    return null;
  }
  function printedBill(groups) {
    const lines = groups.map((g) => [...g.lines].sort((a, b) => b.conf - a.conf)[0]?.text || "").filter(Boolean);
    if (lines.length < 6) return null; // a short handwritten list, not a printed bill
    // the biller: in any reading of any line, also as its company name, and forgiving one misread letter ("MERALC0")
    const words = fold(groups.flatMap((g) => g.lines.map((l) => l.text)).join(" ")), toks = words.split(" ");
    const bl = BILLERS.find(([n, , alts]) => [n, ...alts].some((a) => { const fa = fold(a); return (" " + words + " ").includes(" " + fa + " ") || (!fa.includes(" ") && fa.length >= 5 && toks.some((t) => t.length >= 5 && lev(t, fa) <= 1)); }));
    let amount = null, due = null;
    lines.forEach((l, i) => {
      if (amount == null && /(total\s*)?amount\s*due|total\s*due|please\s*pay|amount\s*to\s*pay|kabuuang\s*bayarin|total\s*bill/i.test(l)) { const v = [l, lines[i + 1] || "", lines[i + 2] || ""].map(moneyIn).find((x) => x.length); if (v) amount = v[0]; }
      if (!due && /due\s*date|on\s*or\s*before|due\s*on|pay\s*before|deadline/i.test(l)) due = [l, lines[i + 1] || ""].map(dateIn).find(Boolean) || null;
    });
    if (amount == null || amount <= 0) return null;
    return { name: bl ? bl[0] : "", cat: bl ? bl[1] : "other", amount, due };
  }
  /** The page's written total says what the amounts should add up to: if swapping handwriting look-alike digits
   *  (1↔7, 3↔8, 4↔9, 5↔6, 0↔8) in one or two amounts makes them add up exactly, use that and mark those lines. */
  function fixByTotal(rows, total) {
    const live = rows.filter((r) => r.amount != null), sum = () => live.reduce((a, r) => a + Number(r.amount), 0);
    if (!live.length || Math.abs(sum() - total) < 0.5) return;
    const SW = { 1: "7", 7: "1", 3: "8", 8: "3", 4: "9", 9: "4", 5: "6", 6: "5", 0: "8" };
    const variants = (n) => { const s = String(n), out = new Set(); for (let i = 0; i < s.length; i++) if (SW[s[i]]) out.add(Number(s.slice(0, i) + SW[s[i]] + s.slice(i + 1))); return [...out].filter((v) => v > 0); };
    const base = sum(), V = live.map((r) => variants(Number(r.amount)));
    for (let i = 0; i < live.length; i++) for (const v of V[i]) if (Math.abs(base - live[i].amount + v - total) < 0.5) { live[i].amount = v; live[i].fixed = true; return; }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) for (const a of V[i]) for (const b of V[j])
      if (Math.abs(base - live[i].amount - live[j].amount + a + b - total) < 0.5) { live[i].amount = a; live[j].amount = b; live[i].fixed = live[j].fixed = true; return; }
  }
  const blankRow = () => (MONEY.has(page.kind) ? { raw: "", desc: "", cname: "", cid: "", amount: null, cat: "other", due: page.kind === "bill" ? page.date : null, conf: 0 } : { raw: "", name: "", qty: 1, amount: null, pid: "", auto: "", score: 0 });

  function review() {
    const kind = page.kind, money = MONEY.has(kind), ps = [...products()].sort((a, b) => a.name.localeCompare(b.name)), cs = [...customers()].sort((a, b) => a.name.localeCompare(b.name));
    const body = el("div", { class: "sheet-body lb-review" });
    const lineSum = () => page.rows.filter((r) => !r.skip).reduce((a, r) => { if (money) return a + (Number(r.amount) || 0); const p = ps.find((x) => x.id === r.pid); return a + (r.amount != null ? Number(r.amount) : p ? (Number(r.qty) || 0) * p.price / 100 : 0); }, 0);
    const ready = (r) => !r.skip && (money ? Number(r.amount) > 0 && (kind === "credit" ? !!(r.cid || (r.cname || "").trim()) : !!(r.desc || "").trim()) : !!(r.pid || r.gname) && Number(r.qty) > 0);
    const updSend = () => { const b = body.querySelector("#lbSend"); if (!b || (!money && !ps.length)) return; const n = page.rows.filter(ready).length;
      b.disabled = !n; b.textContent = b.textContent.replace(/^Send \d+/, `Send ${n}`); };
    const draw = () => {
      const ok = page.rows.filter(ready).length, open = page.rows.filter((r) => !r.skip && !ready(r)).length, sum = lineSum();
      const totalNote = page.total != null ? (Math.abs(sum - page.total) <= 1 ? `✓ Lines add up to the page total ${peso(page.total)}` : `⚠ Lines add up to ${peso(sum)} but the page total says ${peso(page.total)} — check a line`) : money && ok ? `Total of the lines: ${peso(sum)}` : "";
      const rowEl = (r) => {
        const st = r.skip ? "skip" : !ready(r) ? "open" : money ? (kind === "credit" && !r.cid ? "fixed" : r.conf >= 70 ? "good" : "check") : r.note === "mismatch" || r.note === "qtyFixed" ? "warn" : r.pid !== r.auto ? "fixed" : r.score >= 0.75 || r.learned ? "good" : "check";
        const x = el("button", { type: "button", class: "lb-x", "aria-label": r.skip ? "Use this line" : "Skip this line", onclick: () => { r.skip = !r.skip; draw(); }, text: r.skip ? "↺" : "✕" });
        const amt = el("input", { type: "number", inputmode: "decimal", min: "0", step: "any", class: "lb-amt", "aria-label": "Amount in pesos", placeholder: "₱", value: r.amount ?? "", oninput: (e) => { r.amount = e.target.value === "" ? null : Number(e.target.value); updSend(); } });
        let line, extra = null;
        if (kind === "credit") {
          line = el("div", { class: "lb-line money" },
            el("select", { class: "lb-prod", "aria-label": "Customer", onchange: (e) => { r.cid = e.target.value; draw(); } },
              el("option", { value: "", text: r.cname ? `+ New customer: ${r.cname}` : "Choose the customer…" }), cs.map((c) => el("option", { value: c.id, text: c.name, selected: c.id === r.cid }))),
            amt, x);
          if (!r.cid) extra = el("input", { type: "text", class: "lb-desc", "aria-label": "New customer's name", placeholder: "Customer name", value: r.cname || "", oninput: (e) => { r.cname = e.target.value; updSend(); } });
        } else if (money) {
          line = el("div", { class: "lb-line money" },
            el("input", { type: "text", class: "lb-prod", "aria-label": kind === "bill" ? "Bill" : "Expense", placeholder: kind === "bill" ? "e.g. Meralco" : "e.g. Pamasahe", value: r.desc || "", oninput: (e) => { r.desc = e.target.value; updSend(); } }), amt, x);
          extra = el("div", { class: "lb-sub" },
            el("select", { "aria-label": "Category", onchange: (e) => { r.cat = e.target.value; } }, CATS.map(([k2, l2]) => el("option", { value: k2, text: l2, selected: k2 === r.cat }))),
            kind === "bill" ? el("label", { class: "small" }, "Due ", el("input", { type: "date", "aria-label": "Due date", value: r.due || page.date, onchange: (e) => { r.due = e.target.value; } })) : null);
        } else {
          line = el("div", { class: "lb-line" },
            el("input", { type: "number", inputmode: "decimal", min: "0", step: "any", class: "lb-qty", "aria-label": "Quantity", value: r.qty ?? 1, oninput: (e) => { r.qty = e.target.value; updSend(); } }),
            ps.length ? el("select", { class: "lb-prod", "aria-label": "Product", onchange: (e) => { r.pid = e.target.value; r.skip = false; draw(); } },
              el("option", { value: "", text: r.gname ? `＋ New: ${r.gname}` : r.name ? `? ${r.name}` : "Choose the product…" }), ps.map((p) => el("option", { value: p.id, text: p.name, selected: p.id === r.pid })))
              : el("input", { type: "text", class: "lb-prod", "aria-label": "Product name", value: r.gname || r.name || "", placeholder: "Product name", oninput: (e) => { r.gname = ""; r.gcode = ""; r.name = e.target.value; r.pid = ""; } }),
            amt, x);
          const sug = !r.pid && !r.gname && r.gsug?.length ? el("div", { class: "lb-sug" }, el("span", { class: "small muted", text: "Is it…? " }), r.gsug.map((g) => el("button", { type: "button", class: "btn sm", onclick: () => {
            r.gname = g.name; r.gcode = g.code; r.skip = false; const m2 = store.get(GS1_LEARN, {}); if (fold(r.name)) { m2[fold(r.name)] = { name: g.name, code: g.code }; store.set(GS1_LEARN, Object.fromEntries(Object.entries(m2).slice(-300))); } draw(); } }, g.name))) : null;
          extra = sug || (!r.pid && r.gname ? el("div", { class: "small muted", text: `📦 Not in your store yet — known product “${r.gname}”. KELSON adds it when you send.` }) : null) || (r.note === "mismatch" ? el("div", { class: "small warn", text: "Qty × price doesn't match the amount — check it" }) : r.note === "fromAmount" ? el("div", { class: "small muted", text: "Qty worked out from amount ÷ price" })
            : r.note === "qtyFixed" ? el("div", { class: "small warn", text: "Qty corrected from amount ÷ price — check it" }) : null);
        }
        return el("li", { class: "lb-row " + (r.fixed ? "warn" : st) }, r.raw ? el("div", { class: "lb-raw", text: (r.hw ? `✍ ${r.hw}% like your “` : r.typed ? "⌨ “" : "“") + r.raw + "”" + (r.hw ? " — check the numbers" : "") }) : null, line, extra,
          r.fixed ? el("div", { class: "small warn", text: "Amount corrected so the lines match the page total — check it" }) : null);
      };
      const label = { sale: "sales", stock: "stock-in", bill: "bills", expense: "expenses", credit: "credit (utang)" }[kind];
      body.replaceChildren(...[
        el("div", { class: "lb-top" }, el("img", { src: page.preview, alt: "Photo of the page", class: "lb-thumb" }),
          el("div", { class: "lb-opts" },
            el("button", { type: "button", class: "btn sm", id: "lbKindBtn", onclick: ask }, `${(KINDS.find((x) => x[0] === kind) || [])[1] || ""} ${kindName(kind)} · change`),
            el("label", { class: "small" }, kind === "bill" ? "Written on " : "Date ", el("input", { type: "date", id: "lbDate", value: page.date, max: today(), onchange: (e) => { page.date = e.target.value || today(); } })))),
        page.error ? el("p", { class: "warn", text: page.error }) : null,
        page.printed ? el("p", { class: "lb-ok", id: "lbPrinted", text: `Read as a printed bill${page.printed.name ? " (" + page.printed.name + ")" : ""}: the amount due${page.printed.due ? " and due date" : ""} were taken from it. Check them before sending.` }) : null,
        totalNote ? el("p", { class: totalNote.startsWith("⚠") ? "warn" : "lb-ok", id: "lbTotal", text: totalNote }) : null,
        el("p", { class: "muted small", style: "margin:0", text: `${ok} line(s) ready${open ? ` · ${open} need ${money ? (kind === "credit" ? "a customer and amount" : "a name and amount") : "a product"} (or ✕ to skip)` : ""}.` + (money ? "" : " KELSON learns from your fixes.") }),
        ...(() => { const g = money ? [] : page.rows.filter((r) => !r.skip && !r.pid && !r.gname && r.gsug?.length); if (g.length < 2) return [];
          return [el("button", { type: "button", class: "btn", id: "lbAllGuess", onclick: () => { const m2 = store.get(GS1_LEARN, {});
            for (const r of g) { const x = r.gsug[0]; r.gname = x.name; r.gcode = x.code; r.skip = false; if (fold(r.name)) m2[fold(r.name)] = { name: x.name, code: x.code }; }
            store.set(GS1_LEARN, Object.fromEntries(Object.entries(m2).slice(-300))); draw(); } }, `✓ Use the first guess on all ${g.length} lines — then check them`)]; })(),
        page.fromMem ? el("p", { class: "lb-ok", id: "lbFromMem", text: `✍ ${page.fromMem} line(s) filled from your handwriting memory — check them` }) : null,
        el("ul", { class: "lb-rows", id: "lbRows" }, page.rows.map(rowEl)),
        backupPanel(draw, !page.rows.some((r) => !r.skip && (r.pid || r.cid || (r.name || r.desc || "").trim().length >= 3))),
        el("button", { type: "button", class: "btn", onclick: () => { page.rows.push(blankRow()); draw(); } }, "+ Add a line"),
        el("button", { type: "button", class: "btn primary big", id: "lbSend", disabled: !ok, onclick: send }, `Send ${ok} line(s) to KELSON as ${label}`),
        el("button", { type: "button", class: "btn", onclick: () => { sheet.hidden = true; } }, "Retake the photo")].filter(Boolean));
      if (!money && !ps.length) { const b = body.querySelector("#lbSend"); b.disabled = !page.rows.some((r) => !r.skip && r.name); b.textContent = "Send to KELSON (it matches the products there)"; }
    };
    sheet.hidden = false;
    sheet.replaceChildren(el("header", { class: "bar" }, el("button", { class: "icon", type: "button", "aria-label": "Back", onclick: () => { sheet.hidden = true; }, text: "←" }), el("b", { id: "lbTitle", text: "Check the lines" }), el("span")), body);
    draw();
  }


  // ---------- phone backup: say it or type it, and a handwriting memory that learns from you ----------
  // Every line you type for a photo is saved on this phone with a small picture of how you wrote it.
  // Next time a line looks like one you've taught (same shape), KELSON fills it in — no internet, no AI.
  const HW_KEY = "kwscan-hw", HW_MAX = 400, TW = 96, TH = 24;
  const hwAll = () => store.get(HW_KEY, []);
  /** Lines of ink on the cleaned page: rows with ink, split by empty gaps; each gets its ink box. */
  function inkBands(bw) {
    if (!bw) return []; const W = bw.width, H = bw.height, d = bw.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data;
    const ink = (x, y) => d[(y * W + x) * 4] < 128, rows = new Uint32Array(H);
    for (let y = 0; y < H; y++) { let n = 0; for (let x = 0; x < W; x++) if (ink(x, y)) n++; rows[y] = n; }
    const minRow = Math.max(3, W * 0.004), bands = []; let y0 = -1, gap = 0;
    for (let y = 0; y <= H; y++) { const on = y < H && rows[y] >= minRow;
      if (on) { if (y0 < 0) y0 = y; gap = 0; } else if (y0 >= 0 && ++gap > Math.max(4, H * 0.006)) { bands.push([y0, y - gap]); y0 = -1; gap = 0; } }
    // page edges, shadows and fingers sit at the borders: skip bands touching the top/bottom, and keep only the
    // main cluster of ink across each band (stray marks far to the side don't stretch the line)
    const edge = H * 0.02;
    return bands.filter(([a, b]) => b - a >= H * 0.012 && a > edge && b < H - edge).map(([a, b]) => {
      const col = new Uint32Array(W); for (let y = a; y <= b; y++) for (let x = 0; x < W; x++) if (ink(x, y)) col[x]++;
      const runs = []; let r = null; const gapMax = W * 0.05; let gap = 0;
      for (let x = Math.round(W * 0.02); x < W - W * 0.02; x++) { if (col[x]) { if (!r) { r = { x0: x, x1: x, n: 0 }; runs.push(r); } r.x1 = x; r.n += col[x]; gap = 0; } else if (r && ++gap > gapMax) r = null; }
      const best = runs.sort((p, q) => q.n - p.n)[0]; if (!best) return null;
      // tighten the rows to the cluster
      let y0 = b, y1 = a; for (let y = a; y <= b; y++) for (let x = best.x0; x <= best.x1; x++) if (ink(x, y)) { if (y < y0) y0 = y; if (y > y1) y1 = y; break; }
      return { y0, y1, x0: best.x0, x1: best.x1, n: best.n }; }).filter((b) => b && b.n > 40 && b.x1 - b.x0 > W * 0.04 && b.y1 - b.y0 >= 4);
  }
  /** A line as a tiny 96×24 ink picture (bits), so two writings of the same words can be compared. */
  function bandTpl(bw, b) {
    const c = document.createElement("canvas"); c.width = TW; c.height = TH; const x = c.getContext("2d", { willReadFrequently: true });
    x.fillStyle = "#fff"; x.fillRect(0, 0, TW, TH); x.drawImage(bw, b.x0, b.y0, Math.max(1, b.x1 - b.x0 + 1), Math.max(1, b.y1 - b.y0 + 1), 0, 0, TW, TH);
    const d = x.getImageData(0, 0, TW, TH).data; let s = ""; for (let i = 0; i < TW * TH; i++) s += d[i * 4] < 200 ? "1" : "0"; return s;
  }
  /** Shape match 0–1: ink overlap, allowing each stroke to sit one pixel off. */
  function tplSim(a, b) {
    const on = (t, i) => t.charCodeAt(i) === 49, near = (t, i) => { const x = i % TW, y = (i / TW) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < TW && yy < TH && on(t, yy * TW + xx)) return true; } return false; };
    let na = 0, nb = 0, ha = 0, hb = 0; for (let i = 0; i < TW * TH; i++) { if (on(a, i)) { na++; if (near(b, i)) ha++; } if (on(b, i)) { nb++; if (near(a, i)) hb++; } }
    return na && nb ? Math.min(ha / na, hb / nb) : 0;
  }
  /** Fill lines the reader missed from your handwriting memory. */
  function fromMemory() {
    const mem = hwAll(); page.bands = inkBands(page.bw).map((b) => ({ ...b, tpl: bandTpl(page.bw, b) }));
    if (!mem.length || !page.bands.length) return 0; let added = 0;
    for (const b of page.bands) { let best = null; for (const m of mem) { const s = tplSim(b.tpl, m.tpl); if (!best || s > best.s) best = { s, m }; }
      if (!best || best.s < 0.72) continue; const r = parseLine(best.m.line, 90); r.raw = best.m.line; r.hw = Math.round(best.s * 100); r.band = b;
      const same = page.rows.findIndex((x) => x.band === b || (x.pid && x.pid === r.pid) || (fold(x.name) && fold(x.name) === fold(r.name)));
      if (same >= 0) continue; const empty = page.rows.findIndex((x) => !x.pid && !(x.name || "").trim() && !x.typed); if (empty >= 0) page.rows.splice(empty, 1, r); else page.rows.push(r); added++; }
    return added;
  }
  /** Save what you typed against how you wrote it (top-to-bottom order of the lines on the page). */
  function learnHandwriting(lines) {
    const bands = page.bands || []; if (!bands.length || !lines.length) return 0; const mem = hwAll(); let n = 0;
    const pairs = bands.length === lines.length ? bands.map((b, i) => [b, lines[i]]) : lines.length === 1 ? [[bands.reduce((a, b) => (b.n > a.n ? b : a)), lines[0]]] : [];
    for (const [b, line] of pairs) { const t = String(line).trim(); if (!t) continue; const i = mem.findIndex((m) => m.line === t && tplSim(m.tpl, b.tpl) > 0.9); if (i >= 0) continue; mem.push({ tpl: b.tpl, line: t.slice(0, 80), at: Date.now() }); n++; }
    store.set(HW_KEY, mem.slice(-HW_MAX)); return n;
  }
  window.__kwHw = { inkBands, bandTpl, tplSim, cleanPage }; // for tests
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  /** The backup panel: say the lines or type them, one per line ("555 tuna 36"). */
  function backupPanel(redraw, weak) {
    const ta = el("textarea", { id: "lbType", rows: 3, placeholder: "One line each, like you wrote it:\n555 tuna 36\n2 coke mismo 40", "aria-label": "Type or say the lines" });
    const mic = SR ? el("button", { type: "button", class: "btn sm", id: "lbSay", onclick: () => {
      try { const r = new SR(); r.lang = /ID/.test(page.country || "") ? "id-ID" : "fil-PH"; r.interimResults = false; r.continuous = false; mic.textContent = "🎙 Listening… say one line";
        r.onresult = (e) => { const t = [...e.results].map((x) => x[0].transcript).join(" ").trim(); if (t) ta.value = (ta.value.trim() ? ta.value.trim() + "\n" : "") + t; };
        r.onend = () => { mic.textContent = "🎤 Say a line"; }; r.onerror = () => { mic.textContent = "🎤 Say a line"; toast("Voice isn't available here — type the line instead"); }; r.start(); } catch { toast("Voice isn't available here — type the line instead"); } } }, "🎤 Say a line") : null;
    const use = el("button", { type: "button", class: "btn primary sm", id: "lbUseTyped", onclick: () => {
      const lines = ta.value.split(/\n+/).map((x) => x.trim()).filter(Boolean); if (!lines.length) return toast("Type or say a line first");
      const rows = lines.map((t) => { const r = MONEY.has(page.kind) ? parseMoney(t, 95, page.kind) : parseLine(t, 95); r.raw = t; r.typed = true; return r; });
      page.rows = page.rows.filter((x) => x.pid || x.cid || (x.name || x.desc || "").trim().length >= 3 || x.typed).concat(rows);
      const learned = learnHandwriting(lines); toast(learned ? `Added ${rows.length} line(s) · KELSON learned your handwriting for ${learned} of them` : `Added ${rows.length} line(s)`); redraw(); } }, "Use these lines");
    return el("div", { class: "lb-backup" + (weak ? " weak" : ""), id: "lbBackup" },
      el("b", { text: weak ? "✍ The reader couldn't read this handwriting. Say it or type it — KELSON learns your writing for next time." : "✍ Missing a line? Say it or type it" }),
      ta, el("div", { class: "row", style: "gap:6px;flex-wrap:wrap;margin-top:6px" }, mic, use));
  }

  // ---------- sending to KELSON ----------
  function payloadOf(pg) {
    const kind = pg.kind, money = MONEY.has(kind);
    const rows = pg.rows.filter((r) => !r.skip).map((r) => money
      ? { desc: String(r.desc || "").slice(0, 80), cat: r.cat || "other", due: r.due || null, cid: r.cid || "", cname: String(r.cname || "").slice(0, 60), amount: Number(r.amount) || 0, raw: String(r.raw || "").slice(0, 120) }
      : { pid: r.pid || "", name: String((!r.pid && r.gname) || r.name || "").slice(0, 80), code: !r.pid && r.gcode ? String(r.gcode) : "", raw: String(r.raw || "").slice(0, 120), qty: Number(r.qty) || 1, amount: r.amount == null || r.amount === "" ? null : Number(r.amount), auto: r.auto || "" })
      .filter((r) => (money ? r.amount > 0 && (kind === "credit" ? r.cid || r.cname.trim() : r.desc.trim()) : (r.pid || r.name) && r.qty > 0)).slice(0, 80);
    // words nothing matched (skipped product lines) go along so KELSON / the Super Admin can learn them
    const miss = money ? [] : pg.rows.filter((r) => r.skip && !r.pid && (r.name || "").replace(/[^a-z]/gi, "").length >= 3).map((r) => String(r.name).slice(0, 40)).slice(0, 20);
    return { type: "kw-logbook", v: 2, kind, mode: kind === "stock" ? "stock" : "sale", date: pg.date, rows, miss };
  }
  const b64 = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const linkOf = (pl) => APP_BASE + "#logbook-" + b64(JSON.stringify({ v: 2, kind: pl.kind, date: pl.date, rows: pl.rows, miss: pl.miss || [] }));
  function send() {
    const pl = payloadOf(page); if (!pl.rows.length) return;
    try { learnDigits(page.rows); } catch { /* learning is optional */ }
    let sent = false;
    if (opener && !opener.closed && openerOrigin) { try { opener.postMessage(pl, openerOrigin); sent = true; } catch { sent = false; } }
    if (sent) { api.beep(true); toast(`Sent ${pl.rows.length} line(s) to KELSON ✓`); sheet.hidden = true; return; }
    // KELSON isn't open here (or no internet): keep the page and send it from the "waiting" list
    const pend = store.get(PEND_KEY, []); pend.push({ ...pl, at: Date.now() }); store.set(PEND_KEY, pend.slice(-20));
    sheet.hidden = true; renderCam();
    toast(navigator.onLine ? "Saved — tap “waiting” to open KELSON and add it" : "Saved on this phone — send it when you have internet");
  }
  function showPending() {
    const pend = store.get(PEND_KEY, []);
    sheet.hidden = false;
    sheet.replaceChildren(el("header", { class: "bar" }, el("button", { class: "icon", type: "button", "aria-label": "Back", onclick: () => { sheet.hidden = true; }, text: "←" }), el("b", { id: "lbTitle", text: "Pages waiting to send" }), el("span")),
      el("div", { class: "sheet-body" },
        el("p", { class: "muted small", style: "margin:0", text: "Each page opens KELSON and adds its lines. Needs internet." }),
        pend.length ? el("ul", { class: "hist" }, pend.map((pl, i) => el("li", {},
          el("div", { class: "t", text: `${pl.rows.length} line(s) · ${kindName(pl.kind || (pl.mode === "stock" ? "stock" : "sale"))} · ${pl.date}` }),
          el("div", { class: "m" }, pl.rows.slice(0, 3).map((r) => (r.desc != null ? `${r.desc || r.cname} ₱${r.amount}` : `${r.qty} ${r.name || r.raw}`)).join(" · ")),
          el("div", { class: "a" },
            el("a", { class: "btn sm primary", href: linkOf(pl), onclick: () => { const p2 = store.get(PEND_KEY, []); p2.splice(i, 1); store.set(PEND_KEY, p2); } }, "Send"),
            el("button", { type: "button", onclick: () => { const p2 = store.get(PEND_KEY, []); p2.splice(i, 1); store.set(PEND_KEY, p2); showPending(); renderCam(); }, "aria-label": "Delete", text: "✕" })))))
          : el("p", { class: "empty", text: "Nothing waiting." })));
  }
  window.addEventListener("online", renderCam);
  renderCam();
  /** KELSON's own photo button: read a page with the same steps, for the store and writer KELSON gives. */
  async function readFor(img, opt = {}) {
    if (opt.catalog) catalog = opt.catalog;
    const kind = opt.kind === "stock" ? "stock" : "sale";
    const pg = page = { kind: null, pre: kind, date: today(), preview: "", groups: null, rows: [], total: null };
    await readGroups(pg, img);
    if (pg.error) throw new Error(pg.error);
    page.kind = kind; buildRows();
    return page.rows.filter((r) => r.raw || r.pid);
  }
  if (HEADLESS) window.kwLogbookEngine = { read: readFor, learnDigits, version: 1 };
  window.__kwLogbookTest = { parseLine, parseMoney, guessCat, fixByTotal, printedBill, dateIn, moneyIn, cleanPage, readPage, get page() { return page; }, setCatalog(c) { catalog = c; store.set(CAT_KEY, c); renderCam(); }, gs1Page, hwLines, hwReader, inkBands, lineText: (r) => lineText(r), showWords(kind, lines) { page = { kind, date: today(), preview: "", rows: [], total: null }; page.rows = lines.map((t) => { const r = parseLine(t, 50); r.raw = t; return r; }); sheet.hidden = false; textStep(); }, withKind(k, fn) { const p0 = page; page = { ...(p0 || {}), kind: k, rows: p0?.rows || [] }; try { return fn(); } finally { page = p0; } }, async loadGs1() { gs1List = await gs1Names(); return gs1List.length; }, gs1Top };
})();

