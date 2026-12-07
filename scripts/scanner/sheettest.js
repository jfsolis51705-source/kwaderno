// KELSON Pen sample-sheet test. Runs kwPen.learnSheet in the real scanner page (headless Chromium, no network).
// Usage: node scripts/scanner/sheettest.js <scanner site dir> <image>=<letters> [<image>=<letters> …]
//   <letters>: 26 (a–z), 52 (Aa–Zz) or 54 (with Ññ); "0" = a photo with no sheet on it (must not be taken as one).
// Make the made-up sheets first: python3 scripts/scanner/make-sheets.py /tmp/sheets
// Real photos of people's writing stay OUT of the repo: pass them from a private folder.
// If the repo's Playwright can't find its browser, set PW_CHROMIUM to a Chromium binary.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const DIR = process.argv[2], CASES = process.argv.slice(3).map((a) => { const i = a.lastIndexOf('='); return { img: a.slice(0, i), want: +a.slice(i + 1) }; });
let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + g)); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}); const ctx = await b.newContext(); let IMG = '';
  await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); if (u.host !== 'scan.test') return r.fulfill({ status: 404, body: '' });
    const f = u.pathname === '/__t/s.jpg' ? IMG : path.join(DIR, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    const TY = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' }; r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TY[path.extname(f)] || 'application/octet-stream' } }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => T(false, 'page error', e.message));
  await p.goto('https://scan.test/index.html'); await p.waitForFunction(() => window.kwPen, null, { timeout: 30000 });
  for (const { img, want } of CASES) {
    IMG = img;
    const r = await p.evaluate(async () => { const im = await createImageBitmap(await (await fetch('/__t/s.jpg?' + Math.random())).blob()); const hs = window.kwPen.learnSheet(im);
      return { ok: hs.ok, letters: hs.letters, numbers: hs.numbers, labels: hs.glyphs.map((g) => g.ch).join('') }; });
    const name = path.basename(img);
    if (!want) T(!r.ok && r.letters < 24, `${name}: not taken as a sample sheet`, JSON.stringify(r));
    else T(r.ok && r.letters === want && r.numbers >= 11, `${name}: ${want} letters + 0–10, ok`, JSON.stringify(r));
  }
  console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
