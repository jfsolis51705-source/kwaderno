/* KELSON Live talk: the ear. Listens to the microphone and says when a person starts and stops talking, on the phone itself.
   - Voice detector: Silero VAD 6.2.0 (MIT), its 16 kHz weights packed as int8 (vendor/silero-vad-6.2.0, made by
     scripts/livetalk/pack_vad.py) and run here in plain JavaScript: no other library, nothing sent anywhere.
   - Each sentence the person says is handed over once as a short 16 kHz WAV, kept in memory only, never saved.
   window.kwEar is used by the chat's Live talk (demo/kwaderno-mvp.html). Also loads in Node for the tests. */
(() => {
  const SR = 16000, N = 512, CTX = 64;
  // ---------- the voice detector ----------
  class Vad {
    constructor(buf) {
      let at = 0; const f32 = (n) => { const a = new Float32Array(buf.slice(at, at + n * 4)); at += n * 4; return a; };
      const mat = (rows, cols) => { const s = f32(rows), q = new Int8Array(buf, at, rows * cols), w = new Float32Array(rows * cols); at += rows * cols + ((4 - (rows * cols) % 4) % 4);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) w[r * cols + c] = q[r * cols + c] * s[r]; return w; };
      this.enc = [[129, 128, 1], [128, 64, 2], [64, 64, 2], [64, 128, 1]].map(([i, o, stride]) => ({ i, o, stride, w: mat(o, i * 3), b: f32(o) }));
      this.ih = mat(512, 128); this.hh = mat(512, 128); this.bih = f32(512); this.bhh = f32(512); this.ow = mat(1, 128); this.ob = f32(1);
      this.cos = new Float32Array(129 * 256); this.sin = new Float32Array(129 * 256);
      for (let k = 0; k < 129; k++) for (let n = 0; n < 256; n++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / 256), a = 2 * Math.PI * k * n / 256; this.cos[k * 256 + n] = Math.cos(a) * w; this.sin[k * 256 + n] = Math.sin(a) * w; }
      this.reset(); }
    reset() { this.h = new Float32Array(128); this.c = new Float32Array(128); this.tail = new Float32Array(CTX); }
    /** 512 samples (32 ms at 16 kHz) → how sure it is that a person is talking, 0–1 */
    step(x) {
      const p = new Float32Array(CTX + N + 64); p.set(this.tail); p.set(x, CTX); for (let i = 0; i < 64; i++) p[CTX + N + i] = p[CTX + N - 2 - i]; this.tail = x.slice(N - CTX);
      let T = 4, m = new Float32Array(129 * T);
      for (let t = 0; t < T; t++) for (let k = 0; k < 129; k++) { let re = 0, im = 0; const o = t * 128, b = k * 256; for (let n = 0; n < 256; n++) { const v = p[o + n]; re += v * this.cos[b + n]; im += v * this.sin[b + n]; } m[k * T + t] = Math.sqrt(re * re + im * im); }
      for (const { i, o, stride, w, b } of this.enc) { const U = Math.floor((T - 1) / stride) + 1, y = new Float32Array(o * U);
        for (let r = 0; r < o; r++) for (let u = 0; u < U; u++) { let s = b[r]; const c = u * stride; for (let q = 0; q < i; q++) { const wi = (r * i + q) * 3; if (c > 0) s += m[q * T + c - 1] * w[wi]; s += m[q * T + c] * w[wi + 1]; if (c + 1 < T) s += m[q * T + c + 1] * w[wi + 2]; } y[r * U + u] = s > 0 ? s : 0; }
        m = y; T = U; }
      const g = new Float32Array(512); for (let r = 0; r < 512; r++) { let s = this.bih[r] + this.bhh[r]; for (let q = 0; q < 128; q++) s += this.ih[r * 128 + q] * m[q] + this.hh[r * 128 + q] * this.h[q]; g[r] = s; }
      const sg = (v) => 1 / (1 + Math.exp(-v)); let out = this.ob[0];
      for (let q = 0; q < 128; q++) { const c = sg(g[128 + q]) * this.c[q] + sg(g[q]) * Math.tanh(g[256 + q]), h = sg(g[384 + q]) * Math.tanh(c); this.c[q] = c; this.h[q] = h; if (h > 0) out += h * this.ow[q]; }
      return sg(out); } }
  const db = (x) => { let s = 0; for (const v of x) s += v * v; return 10 * Math.log10(s / x.length + 1e-10); };
  /** the voice's pitch in Hz for one 32–64 ms piece (0 = no clear pitch) */
  function pitch(x) { let e = 0; for (const v of x) e += v * v; if (e / x.length < 1e-5) return 0; let best = 0, lag = 0;
    for (let l = 40; l <= 228; l++) { let a = 0, b = 0, c = 0; for (let i = 0; i + l < x.length; i += 2) { a += x[i] * x[i + l]; b += x[i] * x[i]; c += x[i + l] * x[i + l]; } const r = a / Math.sqrt(b * c + 1e-9); if (r > best + 0.02) { best = r; lag = l; } }
    return best > 0.6 ? SR / lag : 0; }
  const median = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  // ---------- one sentence at a time ----------
  // Listening: starts after ~100 ms of voice, ends after ~0.7 s of quiet. While KELSON itself is talking the bar is higher (a surer, longer
  // and louder voice), so its own sound from the speaker doesn't stop it; each false stop raises the bar (tough()).
  class Ear {
    constructor(vad, on) { Object.assign(this, { vad, on, talking: false, bar: 0, floor: -60, own: -45 }); this.clear(); }
    clear() { this.pre = []; this.buf = null; this.run = 0; this.quiet = 0; this.voiced = 0; this.vad.reset(); }
    /** KELSON is speaking (true) or not */
    speaking(on) { if (on !== this.talking) { this.talking = on; this.run = 0; if (on) this.own = -45; } }
    tough() { this.bar = Math.min(3, this.bar + 1); }
    push(x) {
      const p = this.vad.step(x), l = db(x); this.on.level?.(l, p);
      if (!this.buf) {
        if (p < 0.3) this.floor = this.floor * 0.95 + l * 0.05; if (this.talking && p < 0.8) this.own = Math.max(l, this.own - 0.2);
        this.pre.push(x); if (this.pre.length > 24) this.pre.shift();
        const need = this.talking ? 7 + this.bar * 4 : 3, sure = this.talking ? 0.8 : 0.5, loud = !this.talking || !this.bar || l > this.own + this.bar * 3;
        this.run = p > sure && loud ? this.run + 1 : Math.max(0, this.run - 2);
        if (this.run >= need) { this.buf = this.pre.slice(); this.pre = []; this.quiet = 0; this.voiced = this.run; this.run = 0; this.over = this.talking; this.on.start?.({ over: this.over }); }
        return; }
      this.buf.push(x); if (p > 0.5) { this.voiced++; this.quiet = 0; } else if (p < 0.35) this.quiet++;
      if (this.quiet >= 22 || this.buf.length >= 625) { const b = this.buf, over = this.over, sec = this.voiced * N / SR; this.buf = null; this.pre = b.slice(-4); const keep = b.slice(0, Math.max(1, b.length - Math.max(0, this.quiet - 8)));
        this.quiet = 0; const pcm = new Float32Array(keep.length * N); keep.forEach((c, i) => pcm.set(c, i * N));
        if (sec < 0.16) return this.on.drop?.({ over }); // a knock or a click, not a word
        this.on.end?.({ pcm, sec, over, ...voiceOf(pcm) }); } } }
  /** how the voice sounds: loudness (dB) and pitch (Hz) of the voiced parts */
  function voiceOf(pcm) { const f = [], l = []; for (let i = 0; i + 1024 <= pcm.length; i += 1024) { const w = pcm.subarray(i, i + 1024), d = db(w); if (d < -50) continue; const h = pitch(w); if (h) { f.push(h); l.push(d); } } return { hz: median(f), hi: f.length ? f.sort((a, b) => a - b)[Math.floor(f.length * 0.9)] : 0, db: median(l) }; }
  /** 16-bit WAV as a data: URL */
  function wavUrl(pcm) { const n = pcm.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    s(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); s(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 32767, true);
    const u = new Uint8Array(b); let t = ""; for (let i = 0; i < u.length; i += 0x8000) t += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return "data:audio/wav;base64," + btoa(t); }
  if (typeof module !== "undefined" && module.exports) { module.exports = { Vad, Ear, voiceOf, wavUrl, SR, N }; return; }
  // ---------- the microphone ----------
  let vadBuf = null;
  window.kwEar = {
    wavUrl,
    /** opens the microphone; on = {start, end, drop, level, lost}. Returns {speaking, tough, clear, close}. Throws when the microphone is refused. */
    async open(on) {
      vadBuf = vadBuf || (await (await fetch("talk/vad-16k-int8.bin")).arrayBuffer());
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      const AC = window.AudioContext || window.webkitAudioContext, ac = new AC({ sampleRate: SR }), ear = new Ear(new Vad(vadBuf), on); let open = true;
      const feed = (x) => { if (open) ear.push(x); };
      try {
        await ac.resume(); const src = ac.createMediaStreamSource(stream);
        const code = `registerProcessor("kw-ear", class extends AudioWorkletProcessor { constructor() { super(); this.b = new Float32Array(${N}); this.n = 0; }
          process(i) { const x = i[0][0]; if (x) for (const v of x) { this.b[this.n++] = v; if (this.n === ${N}) { this.port.postMessage(this.b); this.b = new Float32Array(${N}); this.n = 0; } } return true; } });`;
        const u = URL.createObjectURL(new Blob([code], { type: "text/javascript" })); try { await ac.audioWorklet.addModule(u); } finally { URL.revokeObjectURL(u); }
        const node = new AudioWorkletNode(ac, "kw-ear", { numberOfOutputs: 0 }); node.port.onmessage = (e) => feed(e.data); src.connect(node);
      } catch (e) { stream.getTracks().forEach((t) => t.stop()); ac.close().catch(() => {}); throw e; }
      const close = () => { if (!open) return; open = false; stream.getTracks().forEach((t) => t.stop()); ac.close().catch(() => {}); };
      stream.getTracks().forEach((t) => t.addEventListener("ended", () => { if (open) { close(); on.lost?.(); } })); // a phone call took the microphone
      return { speaking: (v) => ear.speaking(v), tough: () => ear.tough(), clear: () => ear.clear(), close };
    },
  };
})();
