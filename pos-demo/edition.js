/* KELSON Demo web app (owner, 2026-12-23: "i want real and 1 for demo"; "dont mix demo app real app"). Loaded before shim.js in the
   demo/ build only. The real web app (app/) is on the same website, so this copy keeps its own browser storage: every localStorage key
   and IndexedDB database name gets a "demo" prefix here, and the app runs as the Demo edition (pretend log-in, demo store, nothing sent). */
(function () {
  "use strict";
  window.__kwWebEdition = "demo";
  const P = "demo:";
  try {
    const ls = window.localStorage, S = Storage.prototype, get = S.getItem, set = S.setItem, del = S.removeItem, key = S.key, clr = S.clear;
    const mine = (st) => st === ls;
    S.getItem = function (k) { return get.call(this, mine(this) ? P + k : k); };
    S.setItem = function (k, v) { return set.call(this, mine(this) ? P + k : k, v); };
    S.removeItem = function (k) { return del.call(this, mine(this) ? P + k : k); };
    S.key = function (i) { if (!mine(this)) return key.call(this, i); const ks = []; for (let j = 0; j < this.length; j++) { const k = key.call(this, j); if (k && k.startsWith(P)) ks.push(k.slice(P.length)); } return ks[i] ?? null; };
    S.clear = function () { if (!mine(this)) return clr.call(this); const ks = []; for (let j = 0; j < this.length; j++) { const k = key.call(this, j); if (k && k.startsWith(P)) ks.push(k); } ks.forEach((k) => del.call(this, k)); };
  } catch (e) { /* storage blocked: the app already works without it */ }
  try {
    const idb = window.indexedDB, open = idb.open.bind(idb), drop = idb.deleteDatabase.bind(idb);
    idb.open = (name, v) => (v === undefined ? open("demo-" + name) : open("demo-" + name, v));
    idb.deleteDatabase = (name) => drop("demo-" + name);
  } catch (e) { /* no IndexedDB */ }
})();
