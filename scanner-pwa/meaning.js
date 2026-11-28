/* KELSON meaning model — a small neural network trained by KELSON on store questions (English, Tagalog, Taglish, Urdu, Roman Urdu).
 * It turns a question into 64 numbers ("meaning") and names what the customer wants (hours, delivery, price…).
 * Runs on the phone in plain JavaScript (about 1 MB, downloaded once); nothing is sent anywhere. */
(function (root) {
  "use strict";
  const isMn = /\p{Mn}/u, isLN = /[\p{L}\p{N}]/u;
  function norm(s) {
    let out = "";
    for (const ch of String(s || "").normalize("NFKD")) { if (isMn.test(ch)) continue; out += isLN.test(ch) ? ch.toLowerCase() : " "; }
    return out.split(/\s+/).filter(Boolean);
  }
  const enc = new TextEncoder();
  function fnv(str) { let h = 0x811c9dc5; for (const b of enc.encode(str)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
  function feats(text, B) {
    const ws = norm(text), out = [];
    ws.forEach((w, i) => {
      out.push("w:" + w); if (i) out.push("b:" + ws[i - 1] + "_" + w);
      const p = [..."<" + w + ">"];
      for (const n of [3, 4]) for (let j = 0; j < Math.max(1, p.length - n + 1); j++) out.push("c:" + p.slice(j, j + n).join(""));
    });
    return out.map((f) => fnv(f) % B);
  }
  const b64 = (s) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  function load(m) {
    if (!m || !m.B || !m.D || !Array.isArray(m.labels)) throw new Error("bad model");
    const B = m.B, D = m.D, C = m.labels.length, E = new Int8Array(b64(m.E).buffer), sE = new Float32Array(b64(m.sE).buffer), W = new Int8Array(b64(m.W).buffer), sW = m.sW, bias = m.b;
    if (E.length !== B * D || W.length !== D * C) throw new Error("bad size");
    const cache = new Map();
    function run(text) {
      const key = String(text); if (cache.has(key)) return cache.get(key);
      const f = feats(text, B), x = new Float32Array(D);
      for (const r of f) { const s = sE[r], o = r * D; for (let d = 0; d < D; d++) x[d] += E[o + d] * s; }
      const n = f.length || 1, z = new Float32Array(D); let len = 0;
      for (let d = 0; d < D; d++) { z[d] = Math.tanh(x[d] / n); len += z[d] * z[d]; }
      const logit = new Float32Array(C); let mx = -1e9;
      for (let c = 0; c < C; c++) { let s = bias[c]; for (let d = 0; d < D; d++) s += z[d] * W[d * C + c] * sW; logit[c] = s; if (s > mx) mx = s; }
      let sum = 0; for (let c = 0; c < C; c++) { logit[c] = Math.exp(logit[c] - mx); sum += logit[c]; }
      let best = 0; for (let c = 0; c < C; c++) { logit[c] /= sum; if (logit[c] > logit[best]) best = c; }
      len = Math.sqrt(len) || 1; for (let d = 0; d < D; d++) z[d] /= len;
      const out = { label: m.labels[best], p: logit[best], probs: logit, vec: f.length ? z : null };
      if (cache.size > 500) cache.clear(); cache.set(key, out); return out;
    }
    const cos = (a, b) => { if (!a || !b) return 0; let s = 0; for (let d = 0; d < a.length; d++) s += a[d] * b[d]; return s; };
    return { name: m.name, version: m.version, labels: m.labels, accuracy: m.test?.accuracy, run, cos };
  }
  let pending = null;
  /** Fetch and load the model once (url relative to the page). Resolves null if it cannot load: the other engines still answer. */
  function get(url) { return (pending ??= fetch(url).then((r) => (r.ok ? r.json() : null)).then((m) => (m ? load(m) : null)).catch(() => null)); }
  root.KelsonMeaning = { load, get, feats, norm };
})(typeof window !== "undefined" ? window : globalThis);
