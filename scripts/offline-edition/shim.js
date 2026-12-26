/* KELSON downloadable edition (install link and Android app): stands in for the online platform so KELSON opens and
   works with no signal. Every sale, customer and credit record stays in the app's own storage on this phone.
   With a KELSON account, the SHARED data syncs with the KELSON server, under the same rules as the online version:
   the store's summary (only what the owner chose to share), questions and reports go up; KELSON's answers, rules and
   photo library come down; Super Admin sees every store. Without an account, nothing is sent anywhere.
   Optional backup: the store's records are encrypted on this phone with a key made from the owner's password, so
   KELSON cannot read them; only that account can restore them onto a new phone. */
window.__kwOwnDevice = true;
// the KELSON Demo app (com.kelson.demo, owner's request 2026-12-20) fills itself with the demo store; the real app never does
try { window.__kwDemoApp = window.__kwWebEdition === "demo" || !!(window.KelsonApp && window.KelsonApp.edition && window.KelsonApp.edition() === "demo"); } catch (e) { window.__kwDemoApp = false; } // the Demo APK, or the Demo web app (demo/, edition-demo.js) // this copy runs on the store owner's own phone (the app's copy protection is for shared online views only)
/* KELSON voice on the Android app: the phone's own voice engine (KelsonTTS, from the app) stands in for the browser
   voice, which Android web views don't have. Same calls as the browser's, so every helper voice works unchanged. */
(() => {
  const N = window.KelsonTTS; if (!N) return;
  let voices = []; const vl = new Set(), q = new Map(); let seq = 0;
  const load = () => { try { voices = JSON.parse(N.voices() || "[]").map((v) => ({ name: v.name, lang: v.lang, voiceURI: v.name, localService: !v.net, default: false })); } catch { voices = []; } };
  load();
  class Utt { constructor(text) { Object.assign(this, { text: String(text ?? ""), lang: "", voice: null, rate: 1, pitch: 1, volume: 1, onstart: null, onend: null, onerror: null, onboundary: null, onpause: null, onresume: null }); this._l = {}; }
    addEventListener(t, f) { (this._l[t] ||= []).push(f); } removeEventListener(t, f) { this._l[t] = (this._l[t] || []).filter((x) => x !== f); }
    _fire(t, err) { const e = { type: t, utterance: this, target: this, charIndex: 0, elapsedTime: 0, error: err }; try { this["on" + t]?.(e); } catch { /* page handler */ } for (const f of this._l[t] || []) { try { f(e); } catch { /* page handler */ } } } }
  const syn = {
    get speaking() { return q.size > 0; }, get pending() { return q.size > 1; }, paused: false, onvoiceschanged: null,
    getVoices() { if (!voices.length) load(); return voices.slice(); },
    speak(u) { if (!u) return; const id = "k" + (++seq); q.set(id, u);
      try { N.speak(id, String(u.text || ""), String(u.voice?.lang || u.lang || ""), +u.rate || 1, +u.pitch || 1, String(u.voice?.name || "")); } catch { q.delete(id); setTimeout(() => u._fire?.("error", "synthesis-failed")); } },
    cancel() { const all = [...q.values()]; q.clear(); try { N.stop(); } catch { /* engine gone */ } for (const u of all) u._fire?.("error", "interrupted"); },
    pause() {}, resume() {},
    addEventListener(t, f) { if (t === "voiceschanged") vl.add(f); }, removeEventListener(t, f) { vl.delete(f); },
  };
  window.__kwTTSev = (t, id) => {
    if (t === "ready") { load(); const e = { type: "voiceschanged" }; try { syn.onvoiceschanged?.(e); } catch { /* page */ } for (const f of vl) { try { f(e); } catch { /* page */ } } return; }
    const u = q.get(id); if (!u) return;
    if (t === "start") u._fire("start"); else { q.delete(id); u._fire(t === "done" ? "end" : "error", t === "done" ? undefined : "synthesis-failed"); } };
  try { Object.defineProperty(window, "speechSynthesis", { value: syn, configurable: true, writable: true }); window.SpeechSynthesisUtterance = Utt; } catch { /* keep the browser's */ }
})();
(() => {
  const HUB = { url: "https://njzuhthfvlaapzgzosbu.supabase.co", key: "sb_publishable_MQSK8Hrfm1-cY-r-ZJFvIw_jlE48Bvd" };
  const RESET_URL = "https://jfsolis51705-source.github.io/kwaderno/reset/";
  const DBN = "kelson-offline-cloud", mem = new Map(), subs = new Set(); let dbp = null, loaded = null;
  const open = () => (dbp ??= new Promise((res, rej) => { const r = indexedDB.open(DBN, 2);
    r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains("docs")) d.createObjectStore("docs"); if (!d.objectStoreNames.contains("keys")) d.createObjectStore("keys"); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const persist = (p, v) => open().then((db) => { const st = db.transaction("docs", "readwrite").objectStore("docs"); v === undefined ? st.delete(p) : st.put(v, p); }).catch(() => {});
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const parent = (p) => p.slice(0, p.lastIndexOf("/"));
  const ls = { get: (k, d = null) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked */ } } };
  const load = () => (loaded ??= open().then((db) => new Promise((res) => { const rq = db.transaction("docs").objectStore("docs").openCursor(); rq.onsuccess = () => { const c = rq.result; if (c) { mem.set(c.key, c.value); c.continue(); } else res(); }; rq.onerror = () => res(); }))
    .catch(() => {}).then(async () => { // first run: KELSON's approved answers and discount rules, bundled with this edition
      if ([...mem.keys()].some((k) => k.startsWith("network/"))) return;
      try { const seed = await (await fetch("seed.json")).json(); for (const [k, v] of Object.entries(seed)) { mem.set(k, v); persist(k, v); } } catch { /* offline on first run: no bundled answers yet */ }
    }));
  const snapDoc = (p) => ({ id: p.split("/").pop(), exists: mem.has(p), data: () => clone(mem.get(p)), metadata: { fromCache: false, hasPendingWrites: false } });
  const snapCol = (p) => { const docs = [...mem.keys()].filter((k) => parent(k) === p).map(snapDoc); return { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } }; };
  const fire = (p) => setTimeout(() => { for (const s of subs) if (s.kind === "doc" ? s.path === p : parent(p) === s.path) { try { s.cb(s.kind === "doc" ? snapDoc(s.path) : snapCol(s.path)); } catch { /* listener error */ } } });
  // ---- outbox: shared docs changed on this phone, sent when signed in and online ----
  const outbox = new Set(ls.get("kelson-hub-outbox", []));
  const saveOutbox = () => ls.set("kelson-hub-outbox", [...outbox].slice(-5000));
  const put = async (p, v) => { await load(); if (v === undefined) mem.delete(p); else mem.set(p, clone(v)); fire(p); persist(p, clone(v)); outbox.add(p); saveOutbox(); hub.soon(); };
  const doc = (p) => ({ id: p.split("/").pop(), path: p, get: async () => { await load(); return snapDoc(p); }, set: (v) => put(p, v), replace: (v) => put(p, v),
    update: async (v) => { await load(); if (!mem.has(p)) throw Object.assign(new Error("not found"), { code: "not_found" }); return put(p, { ...mem.get(p), ...v }); },
    delete: () => put(p, undefined), onSnapshot: (cb) => { const s = { kind: "doc", path: p, cb }; subs.add(s); load().then(() => subs.has(s) && cb(snapDoc(p))); return () => subs.delete(s); } });
  const collection = (p) => ({ path: p, doc: (id) => doc(p + "/" + (id || (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)))), get: async () => { await load(); return snapCol(p); },
    onSnapshot: (cb) => { const s = { kind: "col", path: p, cb }; subs.add(s); load().then(() => subs.has(s) && cb(snapCol(p))); return () => subs.delete(s); } });
  let me = ""; try { me = localStorage.getItem("kelson-device-id") || ""; if (!me) { me = "dev-" + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)); localStorage.setItem("kelson-device-id", me); } } catch { me = "dev-local"; }

  // ---------------- KELSON account + sync ----------------
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const keyStore = (op, k, v) => open().then((db) => new Promise((res) => { const tx = db.transaction("keys", op === "get" ? "readonly" : "readwrite"), st = tx.objectStore("keys");
    const rq = op === "get" ? st.get(k) : op === "del" ? st.delete(k) : st.put(v, k); rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); })).catch(() => null);
  // ---- Log in with fingerprint (Android app 42+, Android 9+): the phone's own fingerprint prompt; the app never sees the fingerprint.
  // With it on, "Log out" only locks this phone's account (the sign-in stays on this phone, in the app's own key store, never synced);
  // the fingerprint opens it again. "Log out" with it off, or turning it off, signs out for real.
  const bio = { n: 0, wait: new Map(),
    avail() { try { return !!window.KelsonBio?.available?.(); } catch { return false; } },
    kind() { try { return window.KelsonBio?.kind?.() || (this.avail() ? "finger" : ""); } catch { return ""; } }, // "finger" or "lock" (the phone's screen lock)
    ask(title, cancel) { return new Promise((res) => { if (!this.avail()) return res(false); const id = "b" + (++this.n); this.wait.set(id, res);
      try { window.KelsonBio.check(id, title || "KELSON", cancel || "Use password"); } catch { this.wait.delete(id); res(false); } }); } };
  window.__kwBio = (id, ok) => { const f = bio.wait.get(id); if (f) { bio.wait.delete(id); f(!!ok); } };
  const hub = {
    s: ls.get("kelson-hub-session"), // {access, refresh, exp, email, uid, admin, stores}
    st: { busy: false, lastSync: ls.get("kelson-hub-last"), error: null, backupAt: ls.get("kelson-hub-backup-at") },
    listeners: new Set(),
    emit() { for (const f of this.listeners) { try { f(this.status()); } catch { /* ignore */ } } },
    status() { return { signedIn: !!this.s && !this.s.dead, ended: !!this.s?.dead, email: this.s?.email || null, admin: !!this.s?.admin, mustChange: !!this.s?.mustChange, recoveryAt: this.s?.recoveryAt || null, store: me, pending: outbox.size, lastSync: this.st.lastSync, busy: this.st.busy, error: this.st.error, backupAt: this.st.backupAt, online: navigator.onLine !== false, bio: { avail: bio.avail(), kind: bio.kind(), on: !!ls.get("kelson-bio"), email: ls.get("kelson-bio")?.email || null } }; },
    async auth(path, body) {
      const r = await fetch(HUB.url + "/auth/v1/" + path, { method: "POST", headers: { apikey: HUB.key, "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.msg || j.error_description || j.message || "HTTP " + r.status), { code: j.error_code || j.code || r.status, status: r.status }); return j;
    },
    keep(t, extra = {}) { this.s = { ...(this.s || {}), access: t.access_token, refresh: t.refresh_token, exp: Date.now() + (t.expires_in || 3600) * 1000, email: t.user?.email || this.s?.email, uid: t.user?.id || this.s?.uid, dead: false, ...extra }; ls.set("kelson-hub-session", this.s); },
    async token() {
      if (!this.s || this.s.dead) throw Object.assign(new Error("signed out"), { code: "signed_out" });
      if (Date.now() > this.s.exp - 60000) { try { this.keep(await this.auth("token?grant_type=refresh_token", { refresh_token: this.s.refresh })); }
        catch (e) {
          // the sign-in service said no for good (owner's phone, 2026-12-21: a refused renewal was retried every 2 s and the phone still looked signed in):
          // mark the sign-in as ended, stop retrying, and say "sign in again"; the store's data on the phone is untouched
          if (e.status >= 400 && e.status < 500 || /invalid|not found|revoked|expired/i.test(String(e.message))) { this.s.dead = true; ls.set("kelson-hub-session", this.s); this.st.error = "signin"; this.emit(); throw Object.assign(new Error("signed out"), { code: "signed_out" }); }
          throw e; } }
      return this.s.access;
    },
    async rest(path, opt = {}, retry = true) {
      const r = await fetch(HUB.url + "/rest/v1/" + path, { ...opt, headers: { apikey: HUB.key, authorization: "Bearer " + (await this.token()), "content-type": "application/json", ...(opt.headers || {}) } });
      if (r.status === 401 && retry) { this.s.exp = 0; return this.rest(path, opt, false); }
      return r;
    },
    /** Keep KELSON's free database awake: when the chat is used, at most once a day, one tiny public read (no sign-in, no store data, nothing written). */
    ping() { if (navigator.onLine === false) return; const k = "kelson-hub-ping", t = ls.get(k, 0); if (Date.now() - t < 20 * 3600e3) return; ls.set(k, Date.now());
      fetch(HUB.url + "/rest/v1/rpc/kw_ping", { method: "POST", headers: { apikey: HUB.key, "content-type": "application/json" }, body: "{}", cache: "no-store" }).catch(() => {}); },
    async whoami() { const r = await this.rest("rpc/kw_me", { method: "POST", body: "{}" }); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); },
    /** New account, ready at once (no OTP, no email check). `profile` (name, mobile, store, biz, country, area) goes to the Super Admin. */
    async signUp(email, password, profile) {
      const r = await fetch(HUB.url + "/functions/v1/kw-signup", { method: "POST", headers: { apikey: HUB.key, "content-type": "application/json" }, body: JSON.stringify({ email, password, profile: profile || null }) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 403 && j.error === "confirm_needed") { // Super Admin: confirms by email first
        const u = await this.auth("signup", { email, password }), ids = u.identities ?? u.user?.identities;
        if (Array.isArray(ids) && !ids.length) throw Object.assign(new Error("exists"), { code: "exists" }); // already has an account: no email is sent for a repeat sign-up
        return { confirm: true }; }
      if (!r.ok) throw Object.assign(new Error(j.error || "HTTP " + r.status), { code: j.error || r.status });
      return this.signIn(email, password);
    },
    /** Sign in, make this phone's backup key from the password, and link this phone's store to the account. */
    async signIn(email, password) {
      const t = await this.auth("token?grant_type=password", { email: String(email).trim().toLowerCase(), password });
      this.keep(t); this.st.error = null;
      let salt = null; try { const r = await this.rest("kw_backup?select=salt,sid,updated_at"); const row = r.ok ? (await r.json())[0] : null; salt = row?.salt || null; this.backupRow = row || null; } catch { /* no backup yet */ }
      salt ||= b64(crypto.getRandomValues(new Uint8Array(16)));
      await this.makeKey(password, salt);
      const who = await this.whoami(); this.keep(t, { admin: !!who.admin, stores: who.stores || [], mustChange: !!who.must_change, recoveryAt: who.recovery_at || null });
      const hasStore = await localStoreDocs().then((x) => x.length > 0).catch(() => true);
      if (!who.stores.includes(me) && who.stores.length && !hasStore) return { restore: who.stores[who.stores.length - 1], backup: this.backupRow };
      if (!who.stores.includes(me)) await this.claim();
      ls.set("kelson-hub-cursor", null); // first sync after sign-in: everything this account may see
      for (const k of mem.keys()) if (/^(stores|claims|reports)\//.test(k)) outbox.add(k); saveOutbox();
      return { ok: true, admin: !!who.admin };
    },
    async makeKey(password, salt) {
      const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
      const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: unb64(salt), iterations: 310000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
      await keyStore("put", "backup:" + this.s.uid, { key, salt }); },
    /** New password while signed in (after a fingerprint / screen-lock log-in or an email code): the sign-in service gets the new
     *  password, and this phone's store is backed up again, locked with it (the old backup only opened with the old password). */
    async changePassword(password) {
      if (!this.s) throw Object.assign(new Error("signed out"), { code: "signed_out" }); if (String(password).length < 8) throw Object.assign(new Error("password"), { code: "password" });
      const r = await fetch(HUB.url + "/auth/v1/user", { method: "PUT", headers: { apikey: HUB.key, authorization: "Bearer " + (await this.token()), "content-type": "application/json" }, body: JSON.stringify({ password }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.msg || j.message || "HTTP " + r.status), { code: j.error_code || j.code || r.status });
      await this.makeKey(password, b64(crypto.getRandomValues(new Uint8Array(16)))); ls.set("kelson-hub-backup-sum", null);
      try { await this.rest("rpc/kw_pw_changed", { method: "POST", body: "{}" }); } catch { /* cleared at the next change */ }
      this.s.mustChange = false; ls.set("kelson-hub-session", this.s);
      if (ls.get("kelson-bio")) await keyStore("del", "bio:session"); // a locked sign-in from before is no longer needed
      try { await this.backup(true); } catch { /* backs up at the next sync */ } this.emit(); return true; },
    /** Forgot password with the 6-digit code from the reset email (no link to open): signs in, then sets the new password. */
    async recoverCode(email, code, password) {
      const t = await this.auth("verify", { type: "recovery", email: String(email).trim().toLowerCase(), token: String(code).replace(/\D/g, "") });
      this.keep(t); this.st.error = null; await this.changePassword(password);
      try { const who = await this.whoami(); this.keep(t, { admin: !!who.admin, stores: who.stores || [] }); if (!who.stores.includes(me)) await this.claim(); } catch { /* syncs later */ }
      ls.set("kelson-hub-cursor", null); this.soon(1500); return { ok: true }; },
    /** Forgot password: KELSON's sign-in service emails a reset link that opens the site's /reset/ page (new password there). */
    async recover(email) { await this.auth("recover?redirect_to=" + encodeURIComponent(RESET_URL), { email: String(email).trim().toLowerCase() }); return true; },
    /** A new secret recovery QR for this account (the old one stops working). Only its SHA-256 goes to KELSON; the code itself is
     *  shown once, to print or save. Ask for the password or the phone's fingerprint / screen lock before calling this. */
    async recoveryMake() {
      const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", code = "KELSON-RECOVER-" + Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => abc[x % 32]).join("");
      const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code)))].map((x) => x.toString(16).padStart(2, "0")).join("");
      const r = await this.rest("rpc/kw_recovery_set", { method: "POST", body: JSON.stringify({ p_hash: hash }) });
      if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), { code: r.status });
      this.s.recoveryAt = await r.json().catch(() => new Date().toISOString()); ls.set("kelson-hub-session", this.s); this.emit(); return code; },
    /** Forgot password with the recovery QR: KELSON sets the new password (the QR then stops working), and this phone signs in. */
    async recoverQr(code, password) {
      const r = await fetch(HUB.url + "/functions/v1/kw-account", { method: "POST", headers: { apikey: HUB.key, "content-type": "application/json" }, body: JSON.stringify({ action: "recover", code: String(code).trim(), password }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || "HTTP " + r.status), { code: j.error || r.status });
      return this.signIn(j.email, password); },
    /** Short shop link (owner, 2026-12-21: "the link is too long"): the shop's product list is kept online under the store's name, so the
     *  link is just site/shop?<name>. Only what the customer page shows (names, prices, units, chat contacts, hours); owner-only changes. */
    async shopPublish(slug, catalog, open = true) { const r = await this.rest("rpc/kw_shop_publish", { method: "POST", body: JSON.stringify({ p_slug: slug, p_catalog: catalog, p_open: open }) });
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(new Error(j.message || "HTTP " + r.status), { code: /taken|too_many|bad_slug|bad_catalog|signed_out/.exec(j.message || "")?.[0] || r.status }); }
      return r.json(); },
    async shopRemove(slug) { const r = await this.rest("rpc/kw_shop_remove", { method: "POST", body: JSON.stringify({ p_slug: slug }) }); if (!r.ok) throw new Error("HTTP " + r.status); },
    async claim() { const r = await this.rest("kw_owners", { method: "POST", headers: { prefer: "return=minimal" }, body: JSON.stringify({ sid: me }) });
      if (!r.ok && r.status !== 409) throw new Error("claim " + r.status); this.s.stores = [...new Set([...(this.s.stores || []), me])]; ls.set("kelson-hub-session", this.s); },
    /** Fingerprint on/off for this account on this phone (asks for the fingerprint first). */
    async bioSet(on) { if (!on) { ls.set("kelson-bio", null); await keyStore("del", "bio:session"); this.emit(); return true; }
      if (!this.s || !bio.avail()) return false; if (!(await bio.ask("KELSON", "Cancel"))) return false;
      ls.set("kelson-bio", { email: this.s.email, uid: this.s.uid }); this.emit(); return true; },
    /** Confirm it's the owner (fingerprint, or the screen lock on a phone without one) before a sensitive change, e.g. a new password. */
    bioCheck() { return bio.ask("KELSON", "Cancel"); },
    /** Log out with fingerprint on: lock only (the sign-in waits on this phone for the fingerprint). */
    async bioLock() { if (!this.s || !ls.get("kelson-bio")) return false; await keyStore("put", "bio:session", this.s); this.s = null; ls.set("kelson-hub-session", null); this.emit(); return true; },
    async bioSignIn() { const kept = await keyStore("get", "bio:session"); if (!kept || !ls.get("kelson-bio")) throw Object.assign(new Error("no fingerprint sign-in on this phone"), { code: "nobio" });
      if (!(await bio.ask("KELSON", "Use password"))) throw Object.assign(new Error("fingerprint not confirmed"), { code: "biocancel" });
      this.s = { ...kept, exp: 0 }; ls.set("kelson-hub-session", this.s); await keyStore("del", "bio:session");
      try { await this.token(); } catch (e) { if (navigator.onLine !== false && /invalid|not found|revoked|expired/i.test(String(e.message))) { this.s = null; ls.set("kelson-hub-session", null); ls.set("kelson-bio", null);
        throw Object.assign(new Error("sign in with your password once more"), { code: "bioexpired" }); } } // offline: opens now, refreshes when back online
      this.st.error = null; this.emit(); this.soon(1500); return { ok: true }; },
    async signOut() { ls.set("kelson-bio", null); await keyStore("del", "bio:session"); try { await this.rest("../auth/v1/logout", { method: "POST" }); } catch { /* offline: the session is forgotten here anyway */ }
      if (this.s?.uid) await keyStore("del", "backup:" + this.s.uid); this.s = null; ls.set("kelson-hub-session", null); ls.set("kelson-hub-cursor", null); this.emit(); },
    timer: 0,
    soon(ms = 3000) { clearTimeout(this.timer); if (this.s) this.timer = setTimeout(() => this.sync().catch(() => {}), ms); },
    async push() {
      const paths = [...outbox].filter((p) => !p.startsWith("offcache/")); if (!paths.length) return;
      const row = (p) => ({ path: p, data: mem.has(p) ? mem.get(p) : {}, deleted: !mem.has(p) });
      const send = (rows) => this.rest("kw_docs?on_conflict=path", { method: "POST", headers: { prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows) });
      for (let i = 0; i < paths.length; i += 40) {
        const part = paths.slice(i, i + 40), r = await send(part.map(row));
        if (r.ok) { part.forEach((p) => outbox.delete(p)); saveOutbox(); continue; }
        if (r.status >= 500 || r.status === 401) throw new Error("push " + r.status);
        for (const p of part) { const r1 = await send([row(p)]); // one by one: a doc this account may not write stays on this phone only
          if (r1.ok || (r1.status >= 400 && r1.status < 500 && r1.status !== 401 && r1.status !== 408 && r1.status !== 429)) outbox.delete(p); }
        saveOutbox();
      }
    },
    async pull() {
      let cur = ls.get("kelson-hub-cursor") || "1970-01-01T00:00:00Z";
      for (let page = 0; page < 50; page++) {
        const r = await this.rest(`kw_docs?select=path,data,deleted,updated_at&updated_at=gte.${encodeURIComponent(cur)}&order=updated_at.asc&limit=500`);
        if (!r.ok) throw new Error("pull " + r.status);
        const rows = await r.json(); await load();
        for (const x of rows) { if (outbox.has(x.path)) continue; // this phone's newer change wins until it is sent
          if (x.deleted) { if (mem.has(x.path)) { mem.delete(x.path); persist(x.path, undefined); fire(x.path); } }
          else if (JSON.stringify(mem.get(x.path)) !== JSON.stringify(x.data)) { mem.set(x.path, x.data); persist(x.path, x.data); fire(x.path); } }
        if (rows.length) { cur = rows[rows.length - 1].updated_at; ls.set("kelson-hub-cursor", cur); }
        if (rows.length < 500) break;
      }
    },
    async sync() {
      if (!this.s || this.st.busy || navigator.onLine === false) return; this.st.busy = true; this.emit();
      try { await this.push(); await this.pull(); this.st.lastSync = new Date().toISOString(); ls.set("kelson-hub-last", this.st.lastSync); if (this.st.error !== "signin") this.st.error = null; }
      catch (e) { if (this.st.error !== "signin") this.st.error = navigator.onLine === false ? "offline" : String(e?.message || e).slice(0, 80); }
      finally { this.st.busy = false; this.emit(); }
      this.backupSoon();
    },
    // ---- encrypted backup of the store's records ----
    async backupKey() { return this.s?.uid ? keyStore("get", "backup:" + this.s.uid) : null; },
    backupT: 0,
    backupSoon() { if (!this.s || Date.now() - Date.parse(this.st.backupAt || 0) < 10 * 60000) return; clearTimeout(this.backupT); this.backupT = setTimeout(() => this.backup().catch(() => {}), 2000); },
    async backup(force) {
      const k = await this.backupKey(); if (!k) throw Object.assign(new Error("sign in again to turn on backup"), { code: "nokey" });
      const docs = await localStoreDocs(); if (!docs.length) return null;
      const plain = new TextEncoder().encode(JSON.stringify({ v: 1, sid: me, at: new Date().toISOString(), docs }));
      const sum = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", plain))).slice(0, 24);
      if (!force && sum === ls.get("kelson-hub-backup-sum")) { this.st.backupAt = new Date().toISOString(); ls.set("kelson-hub-backup-at", this.st.backupAt); return { same: true }; }
      const packed = window.CompressionStream ? new Uint8Array(await new Response(new Blob([plain]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()) : plain;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const enc = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k.key, packed));
      const body = { sid: me, salt: k.salt, iv: b64(iv) + (packed === plain ? ".raw" : ".gz"), blob: b64(enc), bytes: enc.length, docs: docs.length };
      const r = await this.rest("kw_backup?on_conflict=uid", { method: "POST", headers: { prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(body) });
      if (!r.ok) throw new Error("backup " + r.status);
      ls.set("kelson-hub-backup-sum", sum); this.st.backupAt = new Date().toISOString(); ls.set("kelson-hub-backup-at", this.st.backupAt); this.emit(); return { docs: docs.length, bytes: enc.length };
    },
    /** Put an account's backup onto this phone (only when this phone has no store yet), then reopen KELSON. */
    async restore() {
      const k = await this.backupKey(); if (!k) throw new Error("sign in first");
      const r = await this.rest("kw_backup?select=*"); const row = r.ok ? (await r.json())[0] : null;
      if (!row) throw Object.assign(new Error("no backup"), { code: "nobackup" });
      const [ivs, kind] = String(row.iv).split(".");
      let packed; try { packed = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(ivs) }, k.key, unb64(row.blob))); }
      catch { throw Object.assign(new Error("password changed: this backup was made with another password"), { code: "badkey" }); }
      const plain = kind === "gz" ? new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()) : packed;
      const data = JSON.parse(new TextDecoder().decode(plain)); const pre = "stores/" + data.sid + "/";
      if (!/^[A-Za-z0-9_-]{6,64}$/.test(data.sid)) throw new Error("bad backup");
      const docs = (data.docs || []).filter(([p]) => typeof p === "string" && p.startsWith(pre));
      await appDb((st) => { for (const [p, v] of docs) st.put(v, p); }, "readwrite");
      try { localStorage.setItem("kelson-device-id", data.sid); } catch { /* blocked */ }
      ls.set("kelson-hub-cursor", null); ls.set("kelson-hub-backup-sum", null); return { docs: docs.length };
    },
  };
  // the app's own store records (IndexedDB "kwaderno-store"): read for the encrypted backup, written by a restore
  const appDb = (fn, mode = "readonly") => new Promise((res, rej) => { const r = indexedDB.open("kwaderno-store", 1); r.onupgradeneeded = () => r.result.createObjectStore("docs");
    r.onerror = () => rej(r.error); r.onsuccess = () => { const db = r.result, tx = db.transaction("docs", mode), out = fn(tx.objectStore("docs")); tx.oncomplete = () => { db.close(); res(out); }; tx.onerror = () => { db.close(); rej(tx.error); }; }; });
  const localStoreDocs = () => new Promise((res, rej) => appDb((st) => { const out = [], pre = "stores/" + me + "/"; const rq = st.openCursor();
    rq.onsuccess = () => { const c = rq.result; if (c) { if (String(c.key).startsWith(pre)) out.push([c.key, c.value]); c.continue(); } }; return out; }).then(res, rej));
  window.__kwHub = hub;
  window.__kwHubAdmin = !!hub.s?.admin; // Super Admin view, on top of this phone's own store
  if (hub.s) { addEventListener("online", () => hub.soon(500)); addEventListener("focus", () => hub.soon(1000)); setInterval(() => { if (document.visibilityState === "visible") hub.sync().catch(() => {}); }, 60000); hub.soon(2500); }

  const user = { id: async () => me, isOwner: async () => false, canEdit: async () => false, can: async () => true, me: async () => ({ id: me, name: "", email: hub.s?.email || "" }), profiles: async () => ({}) };
  // photos are kept inside the store's own records on this phone
  const assets = { upload: async (blob) => ({ id: "local-" + Date.now(), url: await new Promise((r, j) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.onerror = j; fr.readAsDataURL(blob); }), sizeBytes: blob.size, contentType: blob.type }),
    list: async () => ({ assets: [], usage: {} }), delete: async () => {} };
  const downloads = { save: async ({ filename, data }) => { const b = data instanceof Blob ? data : new Blob([data]); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = filename || "kelson.csv"; document.body.append(a); a.click(); a.remove(); } };
  // KELSON AI online reading (opt-in, owner's own key): off until the owner saves a key in Settings. The key stays in this
  // phone's app storage (never synced, never in the app's code). Each read sends only that request's text and photos.
  const AIK = "online:key", AIM = "kelson-online-model", AIHOST = "https://generativelanguage.googleapis.com/v1beta/models/";
  const aiModel = () => ls.get(AIM, "") || "gemini-2.5-flash";
  const aiErr = (code, message) => Object.assign(new Error(message || code), { code, message: message || code });
  const shrink = async (blob, max = 1600) => { // a phone photo is 3–12 MB: send a ~1600 px JPEG instead
    try { const bm = await createImageBitmap(blob), k = Math.min(1, max / Math.max(bm.width, bm.height)), c = document.createElement("canvas");
      c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k); c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height); bm.close?.();
      const out = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85)); if (out) blob = out; } catch { /* send as it is */ }
    return { mime_type: blob.type || "image/jpeg", data: b64(new Uint8Array(await blob.arrayBuffer())) }; };
  async function aiCall(input, opts = {}, json = false, keyOverride) {
    const key = keyOverride || (await keyStore("get", AIK)); if (!key) throw aiErr("unavailable");
    if (navigator.onLine === false) throw aiErr("unavailable", "offline");
    const msgs = typeof input === "string" ? [{ role: "user", content: input }] : Array.isArray(input) ? input : [];
    if (!msgs.length || msgs[msgs.length - 1].role !== "user") throw aiErr("invalid_input");
    const contents = msgs.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: String(m.content ?? "") }] }));
    for (const img of opts.images || []) contents[contents.length - 1].parts.push({ inline_data: await shrink(img) });
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 90000); opts.signal?.addEventListener?.("abort", () => ac.abort());
    let r; try { r = await fetch(AIHOST + encodeURIComponent(aiModel()) + ":generateContent", { method: "POST", signal: ac.signal,
        headers: { "content-type": "application/json", "x-goog-api-key": key }, credentials: "omit", referrerPolicy: "no-referrer",
        body: JSON.stringify({ contents, generationConfig: { temperature: 0, ...(json ? { responseMimeType: "application/json" } : {}) } }) }); }
    catch { throw aiErr(ac.signal.aborted ? "timeout" : "unavailable", "network"); } finally { clearTimeout(t); }
    const body = await r.json().catch(() => ({}));
    if (!r.ok) { const m = String(body?.error?.message || r.status);
      throw aiErr(r.status === 429 ? "rate_limited" : r.status === 400 && /key/i.test(m) ? "bad_key" : r.status === 401 || r.status === 403 ? "bad_key" : r.status === 404 ? "bad_model" : r.status === 400 && /image|inline/i.test(m) ? "image_rejected" : "error", m.slice(0, 200)); }
    const cand = body?.candidates?.[0], text = (cand?.content?.parts || []).map((p) => p.text || "").join("");
    if (!text && body?.promptFeedback?.blockReason) throw aiErr("refused", body.promptFeedback.blockReason);
    try { opts.onText?.({ text, delta: text }); } catch { /* page */ }
    return { text, truncated: cand?.finishReason === "MAX_TOKENS" };
  }
  const sample = Object.assign((input, opts) => aiCall(input, opts), {
    json: async (prompt, opts = {}) => { const { text } = await aiCall(prompt, opts, true);
      const t = text.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
      try { return JSON.parse(t); } catch { throw aiErr("invalid_json"); } },
    limits: async () => ({ images: true }) });
  window.kwOnlineKey = { // for the Settings card only: the page can save, test or remove the key, never read it back
    has: async () => !!(await keyStore("get", AIK)),
    set: async (k) => { k = String(k || "").trim(); if (!/^[\w-]{20,200}$/.test(k)) throw aiErr("bad_key"); await aiCall("Reply with the word OK.", {}, false, k); await keyStore("put", AIK, k); return true; },
    test: async () => (await aiCall("Reply with the word OK.")).text.trim().length > 0,
    remove: async () => { await keyStore("del", AIK); return true; },
    model: (m) => { if (m !== undefined) ls.set(AIM, /^[\w.-]{3,60}$/.test(String(m)) ? String(m) : null); return aiModel(); } };
  // KELSON reading server (owner's decision): a signed-in phone without its own key sends a receipt or bill photo to the
  // KELSON server (kw-read), which reads it with KELSON AI and sends only the text back. Photos only (no chat), ~1600 px,
  // nothing kept on the server but a usage count. The one-time notice in the app comes first; Settings can turn it off.
  const srv = { st: "unknown", at: 0, gemma: false };
  async function srvFetch(body) {
    const go = async () => fetch(HUB.url + "/functions/v1/kw-read", { method: "POST", credentials: "omit", referrerPolicy: "no-referrer",
      headers: { apikey: HUB.key, authorization: "Bearer " + (await hub.token()), "content-type": "application/json" }, body: JSON.stringify(body) });
    let r = await go(); if (r.status === 401 && hub.s) { hub.s.exp = 0; r = await go(); }
    return { r, j: await r.json().catch(() => ({})) }; }
  async function srvReady() { // asks the server once every 10 minutes whether reading is switched on (no photo, nothing counted)
    if (!hub.s) return (srv.st = "signed_out"), false;
    if (navigator.onLine === false) return (srv.st = "offline"), false;
    if (Date.now() - srv.at < 600000 && srv.st !== "unknown") return srv.st === "ready";
    try { const { r, j } = await srvFetch({}); srv.gemma = r.status === 400 && j.gemma === true; srv.st = r.status === 400 ? "ready" : r.status === 503 && j.error === "not_set" ? "not_set" : r.status === 503 && j.error === "off" ? "off" : r.status === 401 ? "signed_out" : "unknown"; }
    catch { srv.st = "unknown"; }
    srv.at = Date.now(); return srv.st === "ready"; }
  async function srvCall(input, opts = {}, json = false) {
    const msgs = typeof input === "string" ? [{ role: "user", content: input }] : Array.isArray(input) ? input : [];
    if (!(opts.images || []).length) throw aiErr("unavailable", "photos only"); // the server only reads photos
    if (navigator.onLine === false) throw aiErr("unavailable", "offline");
    const prompt = msgs.filter((m) => m.role !== "assistant").map((m) => String(m.content ?? "")).join("\n\n");
    const images = []; for (const img of opts.images.slice(0, 2)) { const x = await shrink(img); images.push({ mime: x.mime_type, data: x.data }); }
    const kind = /^(text|receipt|bill|notebook|shelf)$/.test(String(opts.kind || "")) ? opts.kind : "";
    let r, j; try { ({ r, j } = await srvFetch({ prompt, images, json, kind })); } catch (e) { throw aiErr(e?.code === "signed_out" ? "unavailable" : "unavailable", "network"); }
    if (!r.ok) { if (j.error === "not_set" || j.error === "off") { srv.st = j.error; srv.at = Date.now(); }
      throw aiErr(j.error === "waking" ? "waking" : r.status === 429 ? "rate_limited" : j.error === "refused" ? "refused" : r.status === 401 ? "unavailable" : "error", j.error || String(r.status)); }
    const text = String(j.text || ""); try { opts.onText?.({ text, delta: text }); } catch { /* page */ }
    return { text, truncated: !!j.truncated, by: j.by === "gemma" ? "gemma" : "claude" }; }
  const srvSample = Object.assign((input, opts) => srvCall(input, opts), {
    json: async (prompt, opts = {}) => { const { text } = await srvCall(prompt, opts, true);
      const t = text.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim(); const a = t.search(/[[{]/), b = Math.max(t.lastIndexOf("}"), t.lastIndexOf("]"));
      try { return JSON.parse(a >= 0 && b > a ? t.slice(a, b + 1) : t); } catch { /* a long list cut off at the token limit: keep its whole entries */
        const c = t.indexOf("["), d = t.lastIndexOf("}"); if (c >= 0 && d > c) { try { return JSON.parse(t.slice(c, d + 1) + "]"); } catch { /* not a list */ } }
        throw aiErr("invalid_json"); } },
    limits: async () => ({ images: true }) });
  // gemma(): KELSON's own Gemma 4 server is on, so notes may be read there too (never by Claude); read(): notes only, Gemma 4 only
  window.kwReadServer = { status: () => srv.st, gemma: () => srv.st === "ready" && srv.gemma, gemmaReady: async () => (await srvReady()) && srv.gemma, check: async () => { srv.at = 0; return srvReady(); },
    read: async (prompt, image, kind) => { if (!(await srvReady()) || !srv.gemma) throw aiErr("unavailable"); return srvCall(prompt, { images: [image], kind }); },
    // 📒 Notebook Scan (owner's decision 2026-12-24): KELSON's reading server reads messy handwriting with Claude, ~15 s
    notebook: async (prompt, image) => { if (!(await srvReady())) throw aiErr("unavailable"); return srvCall(prompt, { images: [image], kind: "notebook" }); },
    // 📷 Shelf Scan parts (owner, 2026-12-24: "No don't use Claude"): KELSON's Gemma 4 readers only, never Claude and never the owner's own key
    shelf: async (prompt, image) => { if (!(await srvReady())) throw aiErr("unavailable"); return srvSample.json(prompt, { images: [image], kind: "shelf" }); } };
  // 💬 the chat helper online (owner, 2026-12-25): one question the chat wasn't sure of → Gemma 4 hosted by Google (kw-chat), short answer back;
  // the chat keeps it and learns from it for offline use. Signed-in only, never the store's data.
  window.kwChatServer = { ask: async (q, lang, notes, web) => { if (!hub.s || navigator.onLine === false) throw aiErr("unavailable");
    const go = async () => fetch(HUB.url + "/functions/v1/kw-chat", { method: "POST", credentials: "omit", referrerPolicy: "no-referrer",
      headers: { apikey: HUB.key, authorization: "Bearer " + (await hub.token()), "content-type": "application/json" }, body: JSON.stringify({ q, lang, notes: notes || "", web: web || [] }) });
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 50000);
    try { let r = await go(); if (r.status === 401 && hub.s) { hub.s.exp = 0; r = await go(); } const j = await r.json().catch(() => ({}));
      if (!r.ok || !String(j.a || "").trim()) throw aiErr(r.status === 429 ? "rate_limited" : "unavailable", j.error || String(r.status)); return { a: String(j.a), model: j.model || "", used: Array.isArray(j.used) ? j.used : [] }; }
    finally { clearTimeout(tm); } } };
  const caps = { db: { doc, collection }, user, assets, downloads };
  window.claude = { use: async (name) => (name === "sample" ? ((await keyStore("get", AIK)) ? sample : (await srvReady()) ? srvSample : null) : caps[name] || null) };
  window.__KELSON_OFFLINE_EDITION = true;
  window.__OCR_CDN = new URL("cdn", location.href).href; // the reader's language data is kept with this edition
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").then((reg) => {
    // Web app, POS terminal and the desktop icons (owner, 2026-12-23: "demo and real app and setup exe make sure all received update every time i change
    // something"): check the site every 20 min, on return to the window and back online; a new version is used at once when the app is idle (no sale,
    // no open dialog, not typing, 60 s untouched), else "New version ready · Update". The Android app updates through Updater.java instead.
    if (window.KelsonApp) return;
    const check = () => { try { reg.update(); } catch {} };
    setInterval(check, 20 * 60 * 1000); addEventListener("online", check);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
    let had = !!navigator.serviceWorker.controller, touched = Date.now(), ready = false;
    ["pointerdown", "keydown", "touchstart"].forEach((t) => addEventListener(t, () => { touched = Date.now(); }, { passive: true, capture: true }));
    const busy = () => { try { return window.__kwBusy ? window.__kwBusy() : false; } catch { return true; } };
    const go = () => { if (!busy()) location.reload(); };
    const bar = () => { if (document.getElementById("kwUpd")) return; const b = document.createElement("div"); b.id = "kwUpd";
      b.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483000;background:#0e7c86;color:#fff;padding:10px 14px;border-radius:12px;font:600 14px system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3);display:flex;gap:10px;align-items:center";
      b.innerHTML = '<span>✨ New version of KELSON ready</span><button style="background:#fff;color:#0e7c86;border:0;border-radius:8px;padding:6px 10px;font:600 14px system-ui,sans-serif;cursor:pointer">Update</button>';
      b.querySelector("button").onclick = () => location.reload(); document.body.appendChild(b); };
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!had) { had = true; return; }  // the first install on this device: nothing to update yet
      ready = true; if (!busy() && (document.hidden || Date.now() - touched > (window.__kwUpdIdle || 60000))) return go(); bar(); });
    setInterval(() => { if (ready && !busy() && Date.now() - touched > (window.__kwUpdIdle || 60000)) go(); }, 15000);
    window.__kwCheckUpdate = check;
  }).catch(() => {}));
})();
