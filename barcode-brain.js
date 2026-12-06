/* KELSON AI brain for barcodes — offline first, online lookups on at most 5% of scans, everything confirmed is learned.
 * Tier 1  your store's products (sent by KELSON) and barcodes this phone learned before        → offline, instant
 * Tier 1b the offline barcode list (Philippines + Indonesia, from Open Food Facts, ODbL)         → offline
 * Tier 2  memory by company prefix (same first digits = same company) → "probably <brand>"      → offline
 * Tier 3  online product databases — only on a miss, only online, only while ≤5% of scans       → saved for next time
 * Else    "New item" — you name it once (and the price), then it is known offline for good.
 */
(function () {
  "use strict";
  const LEARN = "kwscan-bc-learned", STATS = "kwscan-bc-stats", CAP = 0.05;
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or private */ } };
  let learned = get(LEARN, {}), stats = get(STATS, { scans: 0, online: 0, byTier: {} }), list = null;
  // the offline barcode lists (kept on the phone by the app's offline cache)
  const lists = Promise.all(["app/gs1/ph.json", "app/gs1/id.json"].map((u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null)))
    .then((js) => { list = {}; for (const j of js) if (j && j.p) Object.assign(list, j.p); return list; });
  const catalog = () => get("kwscan-catalog", null);
  const prefixOf = (code, n) => String(code).slice(0, n);
  function storeHit(code) {
    const c = catalog(); if (!c) return null;
    const p = (c.products || []).find((x) => (x.codes || []).includes(code));
    return p ? { name: p.name, price: p.price ? p.price / 100 : null, pid: p.id, tier: "store", label: "In your store" } : null;
  }
  function listHit(code) {
    const v = list && list[code]; if (!v) return null;
    const [name, brand, size] = String(v).split("|");
    return { name: [brand && !name.toLowerCase().includes(brand.toLowerCase()) ? brand : "", name, size].filter(Boolean).join(" ").trim(), brand: brand || "", tier: "list", label: "Barcode list · offline" };
  }
  function prefixGuess(code) {
    // a known code from the same company (longest shared prefix of 7–9 digits) → brand only, as a hint
    const all = Object.keys(learned).concat(list ? Object.keys(list) : []);
    for (const n of [9, 8, 7]) { const pre = prefixOf(code, n), k = all.find((x) => x !== code && x.startsWith(pre)); if (k) { const v = learned[k] || listHit(k); const brand = v && (v.brand || String(v.name || "").split(" ")[0]); if (brand) return { brand, from: k }; } }
    return null;
  }
  function count(tier) { stats.scans++; stats.byTier[tier] = (stats.byTier[tier] || 0) + 1; set(STATS, stats); }
  window.KwBarcodeBrain = {
    ready: lists,
    /** Offline answer right now (no network). */
    lookup(code) {
      code = String(code);
      const s = storeHit(code); if (s) { const l = learned[code]; if (l?.photo) s.photo = l.photo; count("store"); return s; }
      const l = learned[code]; if (l) { count("learned"); return { ...l, tier: "learned", label: l.source === "online" ? "Learned (looked up once)" : "Learned from you" }; }
      const li = listHit(code); if (li) { count("list"); return li; }
      const g = prefixGuess(code); count("miss");
      return { name: "", tier: "new", label: g ? `New item · probably ${g.brand}` : "New item", guess: g?.brand || "" };
    },
    /** May this miss use an online lookup? (online, and online lookups stay within 5% of all scans) */
    gateOpen() { return navigator.onLine && (stats.online + 1) / Math.max(1, stats.scans) <= CAP; },
    usedOnline() { stats.online++; set(STATS, stats); },
    /** Save what was found online or what the person typed: known offline from now on. */
    learn(code, info) { learned[String(code)] = { ...(learned[String(code)] || {}), ...info, at: Date.now() }; set(LEARN, learned); },
    learnedCount: () => Object.keys(learned).length,
    stats: () => ({ ...stats, onlinePct: stats.scans ? Math.round((1000 * stats.online) / stats.scans) / 10 : 0, learned: Object.keys(learned).length }),
  };
})();
