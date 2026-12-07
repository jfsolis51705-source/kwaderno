// Full-page logbook read in the real scanner page with KELSON AI (the Android app's on-phone model) stood in by a
// desktop build of the same reader core (android-app/ai: kelson_reader.cpp + test_main.cpp → kr_test).
// Usage: KR_TEST=<kr_test> KR_MODEL=<gemma .gguf> KR_MMPROJ=<mmproj .gguf> node scripts/scanner/aipagetest.js <scanner site dir> <page photo>
// The page gets window.KelsonAI (as the app gives it) + ai-bridge.js, so the logbook engine takes its KELSON AI path.
// Prints the words (Step 1), the line groups ([AI] = KELSON AI's line) and the products (Step 2).
// Real logbook photos stay OUT of the repo. If Playwright can't find its browser, set PW_CHROMIUM.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), os = require('os'), { execFile } = require('child_process');
const DIR = process.argv[2], IMG = process.argv[3], BRIDGE = path.join(__dirname, '../offline-edition/ai-bridge.js');
const run = (image, system, user) => new Promise((res) => {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'kr-')), pf = path.join(t, 'p.txt'); fs.writeFileSync(pf, user);
  let img = ''; if (image.startsWith('data:')) { img = path.join(t, 'i.jpg'); fs.writeFileSync(img, Buffer.from(image.slice(image.indexOf(',') + 1), 'base64')); }
  execFile(process.env.KR_TEST, [process.env.KR_MODEL, process.env.KR_MMPROJ, img, pf, system || ''], { maxBuffer: 1 << 24 }, (e, out) => {
    fs.rmSync(t, { recursive: true, force: true }); const s = String(out || ''); console.log('  KELSON AI ' + (s.split('\n')[0] || '')); res(e ? 'ERROR: ' + e.message : s.split('\n').slice(1).join('\n').trim()); }); });
(async () => { const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.route('**/*', (r) => { const u = new URL(r.request().url()); let f = null;
    if (u.host === 'scan.test') f = u.pathname === '/__t/page.jpg' ? IMG : path.join(DIR, decodeURIComponent(u.pathname));
    if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return r.fulfill({ status: 404, body: '' });
    const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css' };
    r.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'access-control-allow-origin': '*' } }); });
  const p = await ctx.newPage(); const errs = [], calls = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.exposeFunction('__krRun', async (id, image, system, user) => { calls.push(user.slice(0, 60)); const t = await run(image, system, user);
    await p.evaluate(([i, x]) => window.__kwAIev(x.startsWith('ERROR: ') ? 'error' : 'done', i, x.replace(/^ERROR: /, '')), [id, t]); });
  await p.addInitScript(() => { window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', size: 3.4e9, ramGB: 8 }),
    generate: (id, image, system, user) => { window.__krRun(id, image, system, user); return 'queued'; }, stop() {}, download: () => 'ready', cancel() {}, remove() {} }; });
  await p.addInitScript({ content: fs.readFileSync(BRIDGE, 'utf8') });
  await p.goto('https://scan.test/index.html'); await p.waitForFunction(() => window.__kwLogbookTest && window.kwAI?.ready(), null, { timeout: 30000 });
  const t0 = Date.now();
  await p.evaluate(async () => { const img = await createImageBitmap(await (await fetch('/__t/page.jpg')).blob()); window.__kwLogbookTest.readPage(img); });
  await p.click('#lbKind-stock', { timeout: 60000 });
  await p.waitForSelector('#lbWords', { timeout: 900000 });
  console.log('WITH KELSON AI', Math.round((Date.now() - t0) / 1000) + 's', 'calls:', calls.length);
  console.log((await p.inputValue('#lbWords')).split('\n').map((l) => '  | ' + l).join('\n'));
  console.log('groups:\n' + (await p.evaluate(() => window.__kwLogbookTest.page.groups.map((g) => Math.round(g.y) + ': ' + g.lines.map((l) => (l.ai ? '[AI] ' : '') + JSON.stringify(l.text.trim()) + ' ' + Math.round(l.conf)).join(' | ')).join('\n'))));
  if (process.env.DEBUG) console.log('rows:', JSON.stringify(await p.evaluate(() => window.__kwLogbookTest.page.rows.map((r) => [r.qty, r.name, Math.round(r.conf), r.gname || '', (r.gsug || []).map((x) => x.name).slice(0, 2)]))));
  if (process.env.DEBUG) console.log('parsed:\n' + (await p.evaluate(() => { const T = window.__kwLogbookTest; return T.page.groups.filter((g) => g.lines.some((l) => l.ai)).map((g) => g.lines.map((l) => { const r = T.parseLine(l.text, l.conf, g.qcell); return `${l.ai ? '[AI]' : ''} q=${r.qty} name=${JSON.stringify(r.name)} pid=${r.pid || ''} sc=${(r.score || 0).toFixed(2)} hdr=${!!r.header} cell=${g.qcell ? g.qcell.n + (g.qcell.soft ? 's' : '') : '-'}`; }).join(' || ')).join('\n'); })));
  await p.click('#lbWordsSkip'); await p.waitForTimeout(800);
  const rows = await p.evaluate(() => window.__kwLogbookTest.page.rows.map((r) => `${r.qty} × ${r.gname || (r.gsug || [])[0]?.name + ' ?' || r.name}`));
  console.log('products:\n' + rows.map((x) => '  - ' + x).join('\n'));
  if (errs.length) console.log('ERRORS', errs.join(' | '));
  await b.close(); })().catch((e) => { console.error(e); process.exit(2); });
