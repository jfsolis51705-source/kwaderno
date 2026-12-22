/* KELSON AI on this phone (Android app only): an open model that runs on the phone's own processor after a one-time,
   optional download. Photos and questions given to it never leave the phone. window.kwAI is missing everywhere else
   (browser, scanner site, tests), and every caller then keeps its usual path. */
(() => {
  const N = window.KelsonAI; if (!N) return;
  const jobs = new Map(), subs = new Set(); let seq = 0;
  const status = () => { try { return JSON.parse(N.status() || "{}"); } catch { return {}; } };
  window.__kwAIev = (type, id, data) => {
    const j = id && jobs.get(id);
    if (j) {
      if (type === "partial") { try { j.onText?.(data); } catch { /* page */ } }
      else if (type === "loading") { try { j.onLoading?.(); } catch { /* page */ } }
      else if (type === "done" || type === "error") { jobs.delete(id); clearTimeout(j.t); type === "done" ? j.res(String(data || "").trim()) : j.rej(new Error(data || "error")); }
      return;
    }
    for (const f of subs) { try { f(type, data); } catch { /* page */ } }
  };
  window.kwAI = {
    status, ready: () => status().state === "ready", capable: () => { const s = status(); return !!(s.capable || s.canTry); }, // canTry: a 4 GB phone, slower
    retry: () => N.retry?.(),
    download: (allowData) => N.download(!!allowData), cancel: () => N.cancel(), remove: () => N.remove(),
    on: (f) => { subs.add(f); return () => subs.delete(f); },
    /** Live talk: this app can hand KELSON AI a voice recording (a short WAV) to write down; older apps can't */
    /** Live talk barge-in: stop every answer being written now (the owner cut in) */
    stopAll: () => { for (const id of jobs.keys()) { try { N.stop(id); } catch { /* old app */ } } },
    hears: () => { try { return !!N.hears?.(); } catch { return false; } },
    /** {system, user, image (data: URL or ""), audio (data:audio/wav URL, Live talk), max, onText, onLoading, timeout} → the answer text */
    ask: ({ system = "", user = "", image = "", audio = "", max = 512, onText, onLoading, timeout = 180000 } = {}) => new Promise((res, rej) => {
      const id = "a" + (++seq), r = N.generate(id, audio || image || "", system, user, max);
      if (r !== "queued") return rej(new Error(r));
      jobs.set(id, { res, rej, onText, onLoading, t: setTimeout(() => { if (jobs.delete(id)) { N.stop(id); rej(new Error("slow")); } }, timeout) });
    }),
  };
})();
