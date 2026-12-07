/* KELSON Pen — learns one person's handwriting from a single photo of a sample sheet (a–z and 0–10),
   then fixes letters the logbook reader was unsure about. Our own code, no library, nothing sent anywhere.
   window.kwPen = { SEQ, learnSheet, pack, fixLines, thumb } */
(function () {
  "use strict";
  const AZ = "abcdefghijklmnopqrstuvwxyz", NUM = [..."0123456789", "1", "0"]; // the sheet ends with "10"
  // the ways people write the sample: a–z, Aa–Zz pairs (with or without Ññ), or capitals; each then 0–10
  const LAYOUTS = [
    { id: "lower", seq: [...AZ, ...NUM] },
    { id: "pairs", seq: [...[...AZ].flatMap((c) => [c.toUpperCase(), c]), ...NUM] },
    { id: "pairsN", seq: [...[..."abcdefghijklmnñopqrstuvwxyz"].flatMap((c) => [c.toUpperCase(), c]), ...NUM] },
    { id: "upper", seq: [...AZ.toUpperCase(), ...NUM] }];
  const SEQ = LAYOUTS[0].seq;
  const G = 20; // each letter is kept as a 20×20 picture (0–15 ink levels)
  const DIG = /[0-9]/, LET = /[a-zñ]/i;

  /** Ink map: 1 where the pen wrote. Local threshold, so shadows and yellow paper don't count as ink. */
  function inkOf(src, maxSide) {
    const sw = src.width || src.naturalWidth, sh = src.height || src.naturalHeight;
    const k = maxSide ? Math.min(1, maxSide / Math.max(sw, sh)) : 1, w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const cx = cv.getContext("2d", { willReadFrequently: true }); cx.fillStyle = "#fff"; cx.fillRect(0, 0, w, h); cx.drawImage(src, 0, 0, w, h);
    const px = cx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2];
    const I = new Float64Array((w + 1) * (h + 1)); // integral image
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
    const R = Math.max(8, Math.round(Math.min(w, h) / 40)), ink = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1);
        const s = I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0];
        const m = s / ((x1 - x0) * (y1 - y0)), v = g[y * w + x];
        ink[y * w + x] = v < m * 0.8 && v < 200 ? 1 : 0;
      }
    }
    return { w, h, ink, k, g };
  }

  /** Connected ink marks (8-neighbour), with their boxes. */
  function marks(m) {
    const { w, h, ink } = m, lab = new Int32Array(w * h), out = [], st = [];
    for (let i = 0; i < ink.length; i++) {
      if (!ink[i] || lab[i]) continue;
      const id = out.length + 1; let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0; lab[i] = id; st.push(i);
      while (st.length) {
        const p = st.pop(), x = p % w, y = (p - x) / w; n++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue;
          for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; const q = yy * w + xx; if (ink[q] && !lab[q]) { lab[q] = id; st.push(q); } } }
      }
      out.push({ x0, y0, x1: x1 + 1, y1: y1 + 1, n });
    }
    return out;
  }
  const join = (a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), n: a.n + b.n });
  const xOver = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) / Math.max(1, Math.min(a.x1 - a.x0, b.x1 - b.x0));
  const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] || 0; };

  /** The written letters, in reading order (top row first, left to right). Dots of i and j join their letter. */
  function letters(m) {
    let ms = marks(m);
    const minN = Math.max(6, Math.round((m.w * m.h) / 400000)); // specks
    ms = ms.filter((c) => c.n >= minN && !((c.x1 - c.x0) > m.w * 0.3 && (c.y1 - c.y0) < (c.x1 - c.x0) * 0.12) && (c.y1 - c.y0) < m.h * 0.5 && (c.x1 - c.x0) < m.w * 0.5); // ruled lines, page edges
    // pen ink is dark; the notebook's own light-blue print (lines, date, logo) is not
    ms = ms.filter((c) => { let a = 0, n = 0; for (let y = c.y0; y < c.y1; y += 2) for (let x = c.x0; x < c.x1; x += 2) { const i = y * m.w + x; if (m.ink[i]) { a += m.g[i]; n++; } } return n && a / n < 135; });
    if (!ms.length) return [];
    const hs = ms.filter((c) => c.n >= median(ms.map((x) => x.n)) * 0.5).map((c) => c.y1 - c.y0).sort((x, y) => x - y);
    const H = hs[Math.floor(hs.length * 0.7)] || 10; // about a capital letter's height
    const tall = (a, b) => Math.max(a.y1, b.y1) - Math.min(a.y0, b.y0) <= H * 1.6; // never join letters from two rows
    const big = ms.filter((c) => (c.y1 - c.y0) >= H * 0.3 || (c.x1 - c.x0) >= H * 0.45), small = ms.filter((c) => !big.includes(c));
    // small marks (dots, broken strokes) go to the letter right below/above them
    for (const s of small) {
      let best = null, bd = Infinity;
      for (const b of big) { if (xOver(s, b) < 0.3 || !tall(s, b)) continue; const d = s.y1 <= b.y0 ? b.y0 - s.y1 : s.y0 >= b.y1 ? s.y0 - b.y1 : 0; if (d < H * 0.6 && d < bd) { bd = d; best = b; } }
      if (best) Object.assign(best, join(best, s));
    }
    // pieces of one letter that overlap a lot side to side
    for (let again = true; again;) { again = false;
      for (let i = 0; i < big.length && !again; i++) for (let j = i + 1; j < big.length; j++) {
        const a = big[i], b = big[j], gap = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1);
        if (xOver(a, b) > 0.6 && gap < H * 0.25 && tall(a, b)) { big[i] = join(a, b); big.splice(j, 1); again = true; break; } } }
    // rows, followed left to right so a tilted page still reads row by row
    const rows = [];
    for (const c of [...big].sort((a, b) => a.x0 - b.x0)) {
      const cy = c.y0 + Math.min(c.y1 - c.y0, H) / 2; let r = null, rd = H * 0.6; // by the letter's top part, so a long tail (g, y) stays in its row
      for (const row of rows) { const last = row.items.at(-1); if (last.x1 > c.x0 + (c.x1 - c.x0) * 0.6) continue; const d = Math.abs(cy - row.end); if (d < rd) { rd = d; r = row; } }
      if (r) { r.items.push(c); r.end = r.end * 0.5 + cy * 0.5; r.cy = r.items.reduce((x, it) => x + it.y0 + Math.min(it.y1 - it.y0, H) / 2, 0) / r.items.length; }
      else rows.push({ cy, end: cy, items: [c] });
    }
    // a letter left alone (odd shape or slant) joins the nearest real row
    const full = rows.filter((r) => r.items.length >= 3);
    for (const r of rows.filter((r) => r.items.length < 3)) for (const c of r.items) {
      const ref = c.y0 + Math.min(c.y1 - c.y0, H) / 2; let to = null, td = H * 1.2;
      for (const f of full) { if (c.x0 < f.items[0].x0 - H * 3 || c.x0 > f.items.at(-1).x1 + H * 3) continue; const d = Math.abs(ref - f.cy); if (d < td) { td = d; to = f; } }
      if (to) { to.items.push(c); to.items.sort((a, b) => a.x0 - b.x0); }
    }
    rows.splice(0, rows.length, ...full);
    rows.sort((a, b) => a.cy - b.cy);
    // the sample is one block of rows close together: keep the block with the most letters (not the screen, hand or logo around it)
    const real = rows.filter((r) => r.items.length >= 3), blocks = [];
    for (const r of real) { const b = blocks.at(-1); if (b && (r.cy - b.at(-1).cy < H * 6 || (r.cy - b.at(-1).cy < H * 12 && r.items.length >= 9 && b.at(-1).items.length >= 9))) b.push(r); else blocks.push([r]); }
    const best = blocks.sort((a, b) => b.reduce((x, r) => x + r.items.length, 0) - a.reduce((x, r) => x + r.items.length, 0))[0] || [];
    return best.map((r) => { // a stray mark far off either end of a row (page edge, binding) is not a letter
      const it = r.items.sort((a, b) => a.x0 - b.x0), gaps = it.slice(1).map((c, i) => c.x0 - it[i].x1), far = Math.max(H * 2.5, median(gaps) * 3);
      const mh = median(it.map((c) => c.y1 - c.y0)), mg = median(gaps), stray = (c, gap) => gap > far || (gap > mg * 2 && c.y1 - c.y0 < mh * 0.6);
      while (it.length > 3 && stray(it[0], it[1].x0 - it[0].x1)) it.shift();
      while (it.length > 3 && stray(it.at(-1), it.at(-1).x0 - it.at(-2).x1)) it.pop();
      return it; });
  }

  /** One letter as a small ink picture (keeps its shape; size is kept apart as the width/height ratio). */
  function vec(m, b) {
    const bw = b.x1 - b.x0, bh = b.y1 - b.y0, s = (G - 2) / Math.max(bw, bh), tw = Math.max(1, Math.round(bw * s)), th = Math.max(1, Math.round(bh * s));
    const ox = Math.floor((G - tw) / 2), oy = Math.floor((G - th) / 2), raw = new Float32Array(G * G);
    for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
      const sx0 = b.x0 + Math.floor((tx * bw) / tw), sx1 = Math.max(sx0 + 1, b.x0 + Math.floor(((tx + 1) * bw) / tw));
      const sy0 = b.y0 + Math.floor((ty * bh) / th), sy1 = Math.max(sy0 + 1, b.y0 + Math.floor(((ty + 1) * bh) / th));
      let a = 0, n = 0; for (let y = sy0; y < sy1 && y < m.h; y++) for (let x = sx0; x < sx1 && x < m.w; x++) { a += m.ink[y * m.w + x]; n++; }
      raw[(oy + ty) * G + ox + tx] = n && a / n > 0.08 ? 1 : 0; // ink or not: a thin pen and a thick one look the same
    }
    // soften twice, so the same letter written a little differently still overlaps
    const blur = (src) => { const o = new Float32Array(G * G); for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { let a = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < G && xx >= 0 && xx < G) { const k = dx || dy ? 1 : 2; a += src[yy * G + xx] * k; n += k; } } o[y * G + x] = a / n; } return o; };
    const sm = blur(blur(raw)), v = new Uint8Array(G * G);
    for (let i = 0; i < v.length; i++) v[i] = Math.min(15, Math.round(sm[i] * 15 * 1.6));
    return { v, ar: Math.round((bw / Math.max(1, bh)) * 100) / 100 };
  }
  const hex = (v) => Array.from(v, (x) => x.toString(16)).join("");
  const unhex = (s) => Uint8Array.from(s, (c) => parseInt(c, 16));
  function sim(a, b) { // shape likeness, −1…1
    let ma = 0, mb = 0; for (let i = 0; i < a.length; i++) { ma += a[i]; mb += b[i]; } ma /= a.length; mb /= b.length;
    let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < a.length; i++) { const x = a[i] - ma, y = b[i] - mb; sab += x * y; saa += x * x; sbb += y * y; }
    return saa && sbb ? sab / Math.sqrt(saa * sbb) : 0;
  }

  /** Reads the sample sheet. ok when exactly the 38 marks of a–z and 0–10 were found. */
  /** Reads the sample sheet: the last row is 0–10, the rows above are letters (a–z, Aa–Zz, or with Ññ).
      ok when both counts fit; otherwise the labels are a best guess for the person to check and fix. */
  function learnSheet(src) {
    const m = inkOf(src, 1600), rows = letters(m);
    const numRow = rows.length > 1 && rows.at(-1).length >= 9 && rows.at(-1).length <= 14 ? rows.at(-1) : null;
    const letRows = numRow ? rows.slice(0, -1) : rows, nLet = letRows.reduce((a, r) => a + r.length, 0);
    const lay = { 26: "lower", 52: "pairs", 54: "pairsN" }[nLet] || (nLet > 40 ? "pairs" : "lower");
    const lseq = LAYOUTS.find((L) => L.id === lay).seq.slice(0, -NUM.length);
    const labels = [...letRows.flat().map((_, i) => lseq[i] || "?"), ...(numRow || []).map((_, i) => NUM[i] || "?")];
    const boxes = [...letRows.flat(), ...(numRow || [])];
    const glyphs = boxes.map((b, i) => ({ ch: labels[i], row: i < nLet ? letRows.findIndex((r) => r.includes(b)) : letRows.length, ...vec(m, b), box: { x0: b.x0 / m.k, y0: b.y0 / m.k, x1: b.x1 / m.k, y1: b.y1 / m.k } }));
    const ok = !!numRow && numRow.length === NUM.length && lseq.length === nLet;
    return { ok, layout: lay, found: boxes.length, letters: nLet, numbers: numRow ? numRow.length : 0, need: lseq.length + NUM.length, glyphs };
  }
  /** What is saved for a writer: { ch: [[hex, ratio], …] } (1 and 0 have two samples). */
  function pack(glyphs) { const g = {}; for (const x of glyphs) if (x.ch && x.ch !== "?" && x.ch.length === 1) (g[x.ch] ||= []).push([hex(x.v), x.ar]); return g; }
  /** A small picture of one learned letter, for the check screen. */
  function thumb(item, px) {
    const v = item.v || unhex(item[0]), c = document.createElement("canvas"); c.width = c.height = px || 40; const cx = c.getContext("2d"), s = c.width / G;
    cx.fillStyle = "#fff"; cx.fillRect(0, 0, c.width, c.height);
    for (let i = 0; i < v.length; i++) if (v[i]) { cx.fillStyle = `rgba(10,20,40,${v[i] / 15})`; cx.fillRect((i % G) * s, Math.floor(i / G) * s, s, s); }
    return c;
  }

  const cache = new WeakMap();
  function bank(writer) { // unpacked once per writer
    if (cache.has(writer)) return cache.get(writer);
    const b = []; for (const [ch, list] of Object.entries(writer.g || {})) for (const [h, ar] of list) b.push({ ch, v: unhex(h), ar });
    cache.set(writer, b); return b;
  }
  function classify(v, ar, writer, only) {
    const best = new Map();
    for (const t of bank(writer)) {
      if (only && !only.test(t.ch)) continue;
      const s = sim(v, t.v) - Math.abs(Math.log((ar + 0.05) / (t.ar + 0.05))) * 0.12;
      if (!best.has(t.ch) || s > best.get(t.ch)) best.set(t.ch, s);
    }
    const r = [...best].sort((a, b) => b[1] - a[1]);
    return r.length ? { ch: r[0][0], score: r[0][1], margin: r[0][1] - (r[1] ? r[1][1] : -1) } : null;
  }

  /** Fixes the letters the reader was unsure of, using this writer's own letters.
      lines: Tesseract lines (with words → symbols and boxes) read from canvas cv. Returns [{ text, conf, fixed }]. */
  function fixLines(lines, cv, writer, opts) {
    const o = { maxConf: 75, minScore: 0.62, minMargin: 0.04, ...(opts || {}) };
    if (!writer || !writer.g || !lines?.length) return lines.map((l) => ({ text: l.text, conf: l.confidence, fixed: 0 }));
    const m = inkOf(cv);
    return lines.map((l) => {
      const words = l.words || []; let fixed = 0;
      if (!words.some((wd) => (wd.symbols || []).length)) return { text: l.text, conf: l.confidence, fixed: 0 };
      const text = words.map((wd) => {
        const syms = wd.symbols || [];
        if (!syms.length) return wd.text;
        const lower = syms.map((s) => String(s.text || "").toLowerCase());
        const nd = lower.filter((c) => DIG.test(c)).length, nl = lower.filter((c) => LET.test(c)).length;
        const only = syms.length > 1 && nd > nl ? DIG : syms.length > 1 && nl > nd ? LET : null; // a number stays a number, a word stays a word
        return syms.map((s, i) => {
          const t = s.text || "", bb = s.bbox;
          if (!bb || s.confidence >= o.maxConf || t.length !== 1 || !/[a-z0-9]/i.test(t)) return t;
          const b = { x0: Math.max(0, Math.floor(bb.x0)), y0: Math.max(0, Math.floor(bb.y0)), x1: Math.min(m.w, Math.ceil(bb.x1)), y1: Math.min(m.h, Math.ceil(bb.y1)) };
          if (b.x1 - b.x0 < 2 || b.y1 - b.y0 < 2) return t;
          let ink = 0; for (let y = b.y0; y < b.y1; y++) for (let x = b.x0; x < b.x1; x++) ink += m.ink[y * m.w + x];
          if (!ink) return t;
          const { v, ar } = vec(m, b), c = classify(v, ar, writer, only);
          if (!c || c.score < o.minScore || c.margin < o.minMargin || c.ch.toLowerCase() === lower[i]) return t;
          fixed++; return c.ch;
        }).join("");
      }).join(" ");
      return { text: fixed ? text : l.text, conf: l.confidence, fixed };
    });
  }

  /** A short handwritten number (a quantity cell): its digit pictures, read with the writer's own digits when there are any. */
  function readNumber(src, writer) {
    const m = inkOf(src), ms = marks(m).filter((c) => c.n >= 12);
    if (!ms.length) return null;
    const H = Math.max(...ms.map((c) => c.y1 - c.y0)), parts = ms.filter((c) => c.y1 - c.y0 >= H * 0.35).sort((a, b) => a.x0 - b.x0);
    const ds = []; for (const c of parts) { const l = ds.at(-1); if (l && xOver(l, c) > 0.5) ds[ds.length - 1] = join(l, c); else ds.push(c); }
    if (!ds.length || ds.length > 3) return null;
    const pics = ds.map((b) => vec(m, b));
    if (!writer?.g || !Object.keys(writer.g).some((k) => DIG.test(k))) return { text: null, score: 0, parts: pics };
    let text = "", score = 1;
    for (const { v, ar } of pics) { const c = classify(v, ar, writer, DIG); if (!c) return { text: null, score: 0, parts: pics }; text += c.ch; score = Math.min(score, c.score); }
    return { text, score, parts: pics };
  }

  const api = { SEQ, LAYOUTS, learnSheet, readNumber, pack, fixLines, thumb, classify, _vec: vec, _ink: inkOf, _letters: letters };
  if (typeof window !== "undefined") window.kwPen = api;
  if (typeof module !== "undefined") module.exports = api;
})();
