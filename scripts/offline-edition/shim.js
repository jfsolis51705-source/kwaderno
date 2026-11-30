/* KELSON offline edition: stands in for the online platform so KELSON opens and works with no signal.
   Everything is kept in this phone's own storage (IndexedDB). Nothing is sent anywhere.
   Syncing with KELSON comes later with Mobius Cloud. */
(() => {
  const DBN = "kelson-offline-cloud", mem = new Map(), subs = new Set(); let dbp = null, loaded = null;
  const open = () => (dbp ??= new Promise((res, rej) => { const r = indexedDB.open(DBN, 1); r.onupgradeneeded = () => r.result.createObjectStore("docs"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const persist = (p, v) => open().then((db) => { const st = db.transaction("docs", "readwrite").objectStore("docs"); v === undefined ? st.delete(p) : st.put(v, p); }).catch(() => {});
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const parent = (p) => p.slice(0, p.lastIndexOf("/"));
  const load = () => (loaded ??= open().then((db) => new Promise((res) => { const rq = db.transaction("docs").objectStore("docs").openCursor(); rq.onsuccess = () => { const c = rq.result; if (c) { mem.set(c.key, c.value); c.continue(); } else res(); }; rq.onerror = () => res(); }))
    .catch(() => {}).then(async () => { // first run: KELSON's approved answers and discount rules, bundled with this edition
      if ([...mem.keys()].some((k) => k.startsWith("network/"))) return;
      try { const seed = await (await fetch("seed.json")).json(); for (const [k, v] of Object.entries(seed)) { mem.set(k, v); persist(k, v); } } catch { /* offline on first run: no bundled answers yet */ }
    }));
  const snapDoc = (p) => ({ id: p.split("/").pop(), exists: mem.has(p), data: () => clone(mem.get(p)), metadata: { fromCache: false, hasPendingWrites: false } });
  const snapCol = (p) => { const docs = [...mem.keys()].filter((k) => parent(k) === p).map(snapDoc); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } }; };
  const fire = (p) => setTimeout(() => { for (const s of subs) if (s.kind === "doc" ? s.path === p : parent(p) === s.path) { try { s.cb(s.kind === "doc" ? snapDoc(s.path) : snapCol(s.path)); } catch { /* listener error */ } } });
  const put = async (p, v) => { await load(); if (v === undefined) mem.delete(p); else mem.set(p, clone(v)); fire(p); persist(p, clone(v)); };
  const doc = (p) => ({ id: p.split("/").pop(), path: p, get: async () => { await load(); return snapDoc(p); }, set: (v) => put(p, v), replace: (v) => put(p, v),
    update: async (v) => { await load(); if (!mem.has(p)) throw Object.assign(new Error("not found"), { code: "not_found" }); return put(p, { ...mem.get(p), ...v }); },
    delete: () => put(p, undefined), onSnapshot: (cb) => { const s = { kind: "doc", path: p, cb }; subs.add(s); load().then(() => subs.has(s) && cb(snapDoc(p))); return () => subs.delete(s); } });
  const collection = (p) => ({ path: p, doc: (id) => doc(p + "/" + (id || (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)))), get: async () => { await load(); return snapCol(p); },
    onSnapshot: (cb) => { const s = { kind: "col", path: p, cb }; subs.add(s); load().then(() => subs.has(s) && cb(snapCol(p))); return () => subs.delete(s); } });
  let me = ""; try { me = localStorage.getItem("kelson-device-id") || ""; if (!me) { me = "dev-" + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)); localStorage.setItem("kelson-device-id", me); } } catch { me = "dev-local"; }
  const user = { id: async () => me, isOwner: async () => false, canEdit: async () => false, can: async () => true, me: async () => ({ id: me, name: "", email: "" }), profiles: async () => ({}) };
  // photos are kept inside the store's own records on this phone
  const assets = { upload: async (blob) => ({ id: "local-" + Date.now(), url: await new Promise((r, j) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = j; fr.readAsDataURL(blob); }), sizeBytes: blob.size, contentType: blob.type }),
    list: async () => ({ assets: [], usage: {} }), delete: async () => {} };
  const downloads = { save: async ({ filename, data }) => { const b = data instanceof Blob ? data : new Blob([data]); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = filename || "kelson.csv"; document.body.append(a); a.click(); a.remove(); } };
  const caps = { db: { doc, collection }, user, assets, downloads };
  window.claude = { use: async (name) => caps[name] || null };
  window.__KELSON_OFFLINE_EDITION = true;
  window.__OCR_CDN = new URL("cdn", location.href).href; // the reader's language data is kept with this edition
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
})();
