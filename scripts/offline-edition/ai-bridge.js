/* KELSON AI on this phone (Android app only): an open model that runs on the phone's own processor after a one-time,
   optional download. Photos and questions given to it never leave the phone. window.kwAI is missing everywhere else
   (browser, scanner site, tests), and every caller then keeps its usual path. */
(() => {
  const N = window.KelsonAI; if (!N) return;
  const jobs = new Map(), subs = new Set(), ends = new Set(); let seq = 0;
  const status = () => { try { return JSON.parse(N.status() || "{}"); } catch { return {}; } };
  window.__kwAIev = (type, id, data) => {
    const j = id && jobs.get(id);
    if (id && (type === "done" || type === "error")) { for (const f of ends) f(id); }
    if (j) {
      if (type === "partial") { try { j.onText?.(data); } catch { /* page */ } }
      else if (type === "loading") { try { j.onLoading?.(); } catch { /* page */ } }
      else if (type === "done" || type === "error") { jobs.delete(id); clearTimeout(j.t); type === "done" ? j.res(String(data || "").trim()) : j.rej(new Error(data || "error")); }
      return;
    }
    for (const f of subs) { try { f(type, data); } catch { /* page */ } }
  };
  window.kwAI = {
    onEnd: (f) => ends.add(f),
    status, ready: () => status().state === "ready", capable: () => { const s = status(); return !!(s.capable || s.canTry); }, // canTry: a 4 GB phone, slower
    retry: () => N.retry?.(),
    download: (allowData) => N.download(!!allowData), cancel: () => N.cancel(), remove: () => N.remove(),
    on: (f) => { subs.add(f); return () => subs.delete(f); },
    /** Live talk: this app can hand KELSON AI a voice recording (a short WAV) to write down; older apps can't */
    /** Live talk barge-in: stop every answer being written now (the owner cut in) */
    stopAll: () => { for (const id of jobs.keys()) { try { N.stop(id); } catch { /* old app */ } } },
    hears: () => { try { return !!N.hears?.(); } catch { return false; } },
    /** ends one answer now (Live talk: the owner started talking) */
    stop: (id) => { const j = jobs.get(id); if (!j) return; jobs.delete(id); clearTimeout(j.t); try { N.stop(id); } catch { /* gone */ } j.rej(new Error("stopped")); },
    /** {system, user, image (data: URL or ""), audio (data:audio/wav URL, Live talk), max, onText, onLoading, timeout} → the answer text */
    ask: ({ system = "", user = "", image = "", audio = "", max = 512, onText, onLoading, timeout = 180000, onId } = {}) => new Promise((res, rej) => {
      const id = "a" + (++seq), r = N.generate(id, audio || image || "", system, user, max);
      if (r !== "queued") return rej(new Error(r)); onId?.(id);
      jobs.set(id, { res, rej, onText, onLoading, t: setTimeout(() => { if (jobs.delete(id)) { N.stop(id); rej(new Error("slow")); } }, timeout) });
    }),
  };
})();

/* Live talk's fast engine (Android app with KelsonTalk; the same open model on Google's LiteRT-LM). One door for the chat's Live talk:
   the fast engine when its files are on the phone, else KELSON AI's own files (slower). Nothing leaves the phone either way. */
(() => {
  const A = window.kwAI, F = window.KelsonTalk; if (!A) return;
  const jobs = new Map(), subs = new Set(); let seq = 0;
  const fst = () => { try { return F ? JSON.parse(F.status() || "{}") : {}; } catch { return {}; } };
  window.__kwTalkEv = (type, id, data) => { const j = id && jobs.get(id);
    if (!j) { for (const f of subs) { try { f(type, data); } catch { /* page */ } } return; }
    if (type === "partial") { try { j.onText?.(data); } catch { /* page */ } }
    else if (type === "loading") { try { j.onLoading?.(); } catch { /* page */ } }
    else if (type === "done" || type === "error") { jobs.delete(id); clearTimeout(j.t); type === "done" ? j.res(String(data || "").trim()) : j.rej(new Error(data || "error")); } };
  // KELSON AI's own engine does one job at a time and can't be stopped while it reads the sound, and a stop sent to a job still in line is lost.
  // So the next job is handed over only when the last one has really ended, and a job given up while waiting is never started.
  let running = "", next = null, guard = 0;
  const free = () => { clearTimeout(guard); running = ""; const n = next; next = null; n?.go(); };
  A.onEnd?.((id) => { if (id === running) free(); });
  const basic = (o) => { let id = "", off = false, fail; const done = new Promise((res, rej) => { fail = rej;
      const go = () => { A.ask({ ...o, onId: (x) => { id = running = x; clearTimeout(guard); guard = setTimeout(free, 180000); } }).then(res, (e) => { if (!id) free(); rej(e); }); };
      if (!running) return go(); next?.drop(); next = { go, drop: () => rej(new Error("stopped")) }; });
    const mine = next; return { done, stop: () => { if (off) return; off = true; if (id) return A.stop(id); if (next === mine) next = null; fail(new Error("stopped")); } }; };
  A.talk = {
    /** "fast" | "basic" | "" (KELSON AI's files are not on this phone, or this app is too old to listen) */
    engine: () => (fst().state === "ready" ? "fast" : A.ready() && A.hears() ? "basic" : ""),
    fast: fst, getFast: (allowData) => { try { return F.download(!!allowData); } catch { return "not-capable"; } }, cancelFast: () => F?.cancel?.(), removeFast: () => F?.remove?.(), retryFast: () => F?.retry?.(),
    on: (f) => { subs.add(f); return () => subs.delete(f); },
    warm: (system, temp) => { if (fst().state === "ready") try { F.warm(system, temp); } catch { /* it starts with the first turn */ } },
    release: () => { try { F?.release?.(); } catch { /* old app */ } },
    /** one turn → {done: Promise<text>, stop()}; onText gets the whole answer so far */
    turn({ system = "", user = "", audio = "", max = 110, temp = 0, onText, onLoading, timeout = 90000 } = {}) {
      if (fst().state !== "ready") { if (audio) { system += "\n" + user; user = ""; } /* this engine puts the sound first; Gemma 4 hears much better with the instruction before it */ return basic({ system, user, audio, max, onText, onLoading, timeout }); }
      const id = "t" + (++seq);
      const done = new Promise((res, rej) => { const r = F.generate(id, audio, system, user, max, temp); if (r !== "queued") return rej(new Error(r));
        jobs.set(id, { res, rej, onText, onLoading, t: setTimeout(() => { if (jobs.delete(id)) { F.stop(id); rej(new Error("slow")); } }, timeout) }); });
      return { done, stop: () => { try { F.stop(id); } catch { /* gone */ } const j = jobs.get(id); if (j) { jobs.delete(id); clearTimeout(j.t); j.rej(new Error("stopped")); } } }; },
  };
})();
