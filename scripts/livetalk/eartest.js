// Live talk's ear on real recordings, no browser: node scripts/livetalk/eartest.js <folder of .wav, 16 kHz mono 16-bit, one sentence each>
// Each sentence is played with quiet before and after it, then over KELSON's own voice. The recordings stay outside the repo.
const fs = require("fs"), path = require("path"); const { Vad, Ear, N } = require("../offline-edition/live-ear.js");
const b = fs.readFileSync(path.join(__dirname, "../../vendor/silero-vad-6.2.0/vad-16k-int8.bin")), vad = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const dir = process.argv[2]; let fails = 0; const T = (c, m, g = "") => { console.log((c ? "PASS " : "FAIL ") + m + (c ? "" : " | " + g)); if (!c) fails++; };
const wav = (f) => { const d = fs.readFileSync(f); let o = 12; while (d.toString("latin1", o, o + 4) !== "data") o += 8 + d.readUInt32LE(o + 4); const n = d.readUInt32LE(o + 4) >> 1, x = new Float32Array(n); for (let i = 0; i < n && o + 10 + i * 2 <= d.length; i++) x[i] = d.readInt16LE(o + 8 + i * 2) / 32768; return x; };
const hiss = (n) => Float32Array.from({ length: n }, () => (Math.random() - 0.5) * 0.002);
function run(parts, speaking) { const ev = [], ear = new Ear(new Vad(vad), { start: () => ev.push("start"), end: (v) => ev.push(v), drop: () => ev.push("drop"), level() {} }); if (speaking) ear.speaking(true); for (const x of parts) for (let i = 0; i + N <= x.length; i += N) ear.push(x.subarray(i, i + N)); return ev; }
const files = fs.readdirSync(dir).filter((f) => /\.wav$/.test(f)).sort(); let ok = 0, over = 0, len = 0;
for (const f of files) { const x = wav(path.join(dir, f)), ends = run([hiss(16000), x, hiss(32000)]).filter((e) => e.pcm); if (ends.length >= 1) ok++; len += ends.reduce((a, e) => a + e.sec, 0) / (x.length / 16000);
  if (run([hiss(16000), x, hiss(32000)], true).some((e) => e.pcm && e.over)) over++; }
T(ok === files.length, `heard every sentence start and end: ${ok} of ${files.length}`); T(over >= files.length * 0.9, `heard the owner over KELSON's voice: ${over} of ${files.length}`);
console.log(`kept ${(100 * len / files.length).toFixed(0)}% of each recording's length`);
T(!run([hiss(16000 * 20)]).length, "20 s of quiet room: nothing heard"); const knock = hiss(48000); for (let i = 0; i < 600; i++) knock[16000 + i] = Math.random() - 0.5; T(!run([knock]).some((e) => e.pcm), "a knock is not speech");
console.log(fails ? "SOME FAILED" : "ALL PASS"); process.exit(fails ? 1 : 0);
