// KELSON handwriting study: run the app's own handFix (taken from demo/kwaderno-mvp.html between /*HANDFIX>*/ and /*<HANDFIX*/)
// over a reader's output, with the words the app knows offline (its built-in store words + the learning pack's words).
// Usage: node apply_fix.js <app html> <pack.json> <reads.json> <out.json>
const fs = require("fs");
const [htmlFile, packFile, inFile, outFile] = process.argv.slice(2);
const html = fs.readFileSync(htmlFile, "utf8");
const block = html.split("/*HANDFIX>*/")[1].split("/*<HANDFIX*/")[0];
const seed = eval(html.match(/const OCR_SEED = (\[[\s\S]*?\]\]);/)[1]);
const { HAND_NOTE, handFix } = new Function(block + "; return { HAND_NOTE, handFix };")();
const pack = JSON.parse(fs.readFileSync(packFile, "utf8"));
const words = [...HAND_NOTE, ...seed.flat(), ...(pack.words || []).flat(), ...((pack.hand && pack.hand.words) || [])];
const reads = JSON.parse(fs.readFileSync(inFile, "utf8"));
let n = 0;
const out = reads.map((r) => { const f = handFix(r.text, words); n += f.changes.length; return { ...r, text: f.text, changes: f.changes }; });
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(`fixed ${n} words in ${reads.length} photos (vocabulary ${new Set(words).size} words)`);
