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
