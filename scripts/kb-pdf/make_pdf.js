// KELSON knowledge PDFs (owner, 2026-12-23: "build a pdf … full knowledge … also the english pdf"): the business know-how pack
// (data/kelson-faq/biz-kb.json, EN / TL / ID) and the English reading & reply guide, as print-ready A4 PDFs.
// Run: node scripts/kb-pdf/make_pdf.js <out-dir>   (outputs stay outside the repo)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'), OUT = process.argv[2] || '.';
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CSS = `@page{size:A4;margin:16mm 14mm 18mm}body{font:10.5pt/1.45 "Noto Sans","DejaVu Sans",Arial,sans-serif;color:#1d2a30;margin:0}
.cover{height:250mm;display:flex;flex-direction:column;justify-content:center;padding:0 8mm;background:linear-gradient(135deg,#0d3b40,#0f6b6b);color:#fff;border-radius:6mm;page-break-after:always}
.cover h1{font-size:30pt;margin:0 0 4mm}.cover p{font-size:12pt;opacity:.9;max-width:150mm}.brand{letter-spacing:.3em;font-weight:700;color:#7fe3d4;margin-bottom:10mm}
tr{page-break-inside:avoid}
h2{color:#0f6b6b;border-bottom:2px solid #0f6b6b;padding-bottom:1.5mm;margin:8mm 0 3mm;page-break-after:avoid}
.toc li{margin:1mm 0}.card{border:1px solid #cfe3e0;border-radius:3mm;padding:3mm 4mm;margin:0 0 3mm;page-break-inside:avoid}
.q{font-weight:700;color:#0d3b40}.lab{display:inline-block;min-width:9mm;font-size:8pt;font-weight:700;color:#fff;background:#0f6b6b;border-radius:1.5mm;text-align:center;margin-right:2mm}
.lab.tl{background:#c2571a}.lab.id{background:#7a3db8}.row{margin:1.2mm 0}.qs{font-size:9pt;color:#53656b}
table{border-collapse:collapse;width:100%;margin:2mm 0 3mm;page-break-inside:avoid;font-size:9.5pt}th{background:#0f6b6b;color:#fff;text-align:left}th,td{border:1px solid #cfe3e0;padding:1.5mm 2mm;vertical-align:top}
tr:nth-child(even) td{background:#f2f8f7}.note{font-size:9pt;color:#53656b;border-left:3px solid #c2571a;padding-left:3mm;margin:4mm 0}`;
const page = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}</body></html>`;
// KELSON icon menus (owner, 2026-12-23): say or type an icon's name in the chat (or hold 🎤 / the helper 2 s and say it); KELSON lists what it can tell
// about it, numbered, and reads it aloud when asked by voice. From data/kelson-faq/icon-menus.json (scripts/kb-pdf/export_menus.js).
function iconMenusHtml(im) { const L = ['en', 'tl', 'id'], key = (lg, k) => im[lg].find((x) => x.key === k);
  let b = `<h2 style="page-break-before:always">KELSON icon menus: ask by chat or voice</h2>
  <p>Say or type the name of any icon, for example <b>"stock"</b>, <b>"reports"</b> or <b>"utang"</b>. KELSON answers <i>"What would you like to know about Stock?"</i> with numbered choices. Answer with the number ("2", "two", "dalawa", "dua"), the choice's name ("fast moving") or a word from it. Answers come from the store's own records on the phone; reports for 7 days or more need the owner PIN.</p>
  <div class="note"><b>By voice:</b> hold the helper button or the chat's 🎤 for 2 seconds (the chat stays hidden), or tap 🎤 once. When the question was spoken, KELSON reads the choices aloud ("Number 1, How does it work. Number 2, …"), finishes talking, then listens again for "one", "two" or the name. Typing never stops the voice; Send lets the sentence being said finish first.</div>
  <table style="page-break-inside:auto"><tr><th>Icon</th><th>Say or type (any of these)</th><th>Choices</th></tr>`;
  for (const s of im.en) b += `<tr><td><b>${esc(s.name)}</b></td><td>${esc(s.words.slice(0, 8).join(', '))}</td><td>${s.opts.map((o, i) => `${i + 1}. ${esc(o.l)}`).join('<br>')}</td></tr>`;
  b += `</table>`;
  for (const s of im.en) { b += `<div class="card"><div class="q">${esc(s.name)}</div><div class="qs">${L.map((lg) => esc(key(lg, s.key).name)).join(' · ')}</div>`;
    b += `<table><tr><th>#</th><th>English</th><th>Tagalog</th><th>Bahasa Indonesia</th></tr>` + s.opts.map((o, i) => `<tr><td>${i + 1}</td>${L.map((lg) => `<td>${esc(key(lg, s.key).opts[i].l)}</td>`).join('')}</tr>`).join('') + `</table>`;
    s.opts.forEach((o, i) => { if (o.how) b += `<div class="row"><span class="lab">${i + 1}</span>${esc(o.how)}</div>`; });
    b += `</div>`; }
  return b; }
function bizHtml() { const kb = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/kelson-faq/biz-kb.json'), 'utf8')); const by = {};
  for (const x of kb.items) (by[x.s] = by[x.s] || []).push(x);
  let b = `<div class="cover"><div class="brand">KELSON</div><h1>Business Knowledge Pack</h1><p>Marketing · Finance · Accounting · Sales · Logistics · Data analysis · Data science · Strategy · Risk management</p><p>${kb.items.length} practical answers for sari-sari stores, coffee shops, eateries, barber shops and salons, in English, Tagalog and Bahasa Indonesia. The same answers live inside the KELSON chat, offline.</p><p style="font-size:9pt;opacity:.75">Version ${kb.v} · General guidance, not legal, tax or financial advice. Rules differ by city and country; check with your local office or an accountant.</p></div>`;
  const im = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/kelson-faq/icon-menus.json'), 'utf8')).langs;
  b += `<h2>Contents</h2><ol class="toc"><li>KELSON icon menus: ask by chat or voice (${im.en.length} icons)</li>` + Object.entries(kb.topics).map(([k, n]) => `<li>${esc(n)} (${(by[k] || []).length})</li>`).join('') + `</ol>`;
  b += iconMenusHtml(im);
  b += `<div class="note">How KELSON uses this pack: the phone answers these questions offline, in the asker's language, even with the words in any order. When the owner wants more, "🧠 Deeper answer" sends only the question to KELSON's team computer, and the answer comes back to the chat. Wordings the owner uses are remembered on the phone ("mali / wrong" forgets them).</div>`;
  for (const [k, n] of Object.entries(kb.topics)) { b += `<h2>${esc(n)}</h2>`;
    for (const x of by[k] || []) b += `<div class="card"><div class="q">${esc(x.q)}</div><div class="qs">${esc(x.tl)} · ${esc(x.qid)}</div>
      <div class="row"><span class="lab">EN</span>${esc(x.a[0])}</div><div class="row"><span class="lab tl">TL</span>${esc(x.atl[0])}</div><div class="row"><span class="lab id">ID</span>${esc(x.aid[0])}</div></div>`; }
  return page('KELSON Business Knowledge Pack', b); }
function engHtml() { const g = JSON.parse(fs.readFileSync(path.join(__dirname, 'english_guide.json'), 'utf8'));
  let b = `<div class="cover"><div class="brand">KELSON</div><h1>${esc(g.title)}</h1><p>${esc(g.sub)}</p></div><h2>Contents</h2><ol class="toc">` + g.sections.map((s) => `<li>${esc(s.h.replace(/^\d+\.\s*/, ''))}</li>`).join('') + `</ol>`;
  for (const s of g.sections) { b += `<h2>${esc(s.h)}</h2>`; for (const p of s.p || []) b += `<p>${esc(p)}</p>`;
    if (s.t) b += `<table><tr>${s.t[0].map((c) => `<th>${esc(c)}</th>`).join('')}</tr>` + s.t.slice(1).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('') + `</table>`; }
  return page(g.title, b); }
(async () => { const br = await chromium.launch(); const pg = await br.newPage();
  for (const [f, html] of [['KELSON-Business-Knowledge.pdf', bizHtml()], ['KELSON-English-Reading-Guide.pdf', engHtml()]]) {
    await pg.setContent(html, { waitUntil: 'load' });
    await pg.pdf({ path: path.join(OUT, f), format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="font-size:7pt;color:#889;width:100%;text-align:center">KELSON · <span class="pageNumber"></span> / <span class="totalPages"></span></div>', margin: { top: '16mm', bottom: '18mm', left: '14mm', right: '14mm' } });
    console.log('wrote', path.join(OUT, f)); }
  await br.close(); })();
