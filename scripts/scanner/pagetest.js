// Full-page logbook read in the real scanner page (headless Chromium), for comparing the readers on one photo.
// Usage: node scripts/scanner/pagetest.js <scanner site dir> on|off <page photo>
//   on  = also use the handwriting reader (TrOCR). Its model is served from HW_MODELS (a local copy laid out as
//         <HW_MODELS>/Xenova/trocr-small-handwritten/...), so the test needs no internet. off = Tesseract only.
// Prints the words (Step 1), the line groups ([HW] = handwriting reader's line) and the products (Step 2).
// Real logbook photos stay OUT of the repo. If Playwright can't find its browser, set PW_CHROMIUM.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const DIR = process.argv[2], HW = process.argv[3] === 'on', IMG = process.argv[4], MODELS = process.env.HW_MODELS || '';
(async () => { const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); let f = null;
    if (u.host === 'scan.test') f = u.pathname === '/__t/page.jpg' ? IMG : path.join(DIR, decodeURIComponent(u.pathname));
    else if (u.host === 'huggingface.co') { const m = u.pathname.match(/^\/(Xenova\/trocr-small-handwritten)\/resolve\/[^/]+\/(.+)$/); if (m) f = path.join(MODELS, m[1], m[2]); }
    if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css' };
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'access-control-allow-origin': '*' } }); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('https://scan.test/index.html'); await p.waitForFunction(() => window.__kwLogbookTest, null, { timeout: 30000 });
  if (HW) await p.evaluate(() => localStorage.setItem('kwscan-hw-ready', 'true'));
  const t0 = Date.now();
  await p.evaluate(async () => { const img = await createImageBitmap(await (await fetch('/__t/page.jpg')).blob()); window.__kwLogbookTest.readPage(img); });
  await p.click('#lbKind-stock', { timeout: 60000 });
  await p.waitForSelector('#lbWords', { timeout: 900000 });
  console.log(HW ? 'WITH handwriting reader' : 'WITHOUT', Math.round((Date.now() - t0) / 1000) + 's');
  console.log((await p.inputValue('#lbWords')).split('\n').map((l) => '  | ' + l).join('\n'));
  console.log('groups:\n' + (await p.evaluate(() => window.__kwLogbookTest.page.groups.map((g) => Math.round(g.y) + ': ' + g.lines.map((l) => (l.hw2 ? '[HW] ' : '') + JSON.stringify(l.text.trim()) + ' ' + Math.round(l.conf)).join(' | ')).join('\n'))));
  await p.click('#lbWordsSkip'); await p.waitForTimeout(800);
  const rows = await p.evaluate(() => window.__kwLogbookTest.page.rows.map((r) => `${r.qty} × ${r.gname || (r.gsug || [])[0]?.name + ' ?' || r.name}`));
  console.log('products:\n' + rows.map((x) => '  - ' + x).join('\n'));
  if (errs.length) console.log('ERRORS', errs.join(' | '));
  await b.close(); })().catch((e) => { console.error(e); process.exit(2); });
