// KELSON's text reader for printed text and neat writing (PP-OCR on ONNX Runtime Web, owner 2026-12-24): the scanner page names the
// 3 readers and where each is used; Text Scan reads printed text with it, offline, and says so; kw-ppocr "off" (or no reader files) →
// the basic reader, as before; a changed file is refused (SHA-256). Needs PPOCR=<scripts/ppocr/fetch.py output> for the reading checks
// (kept outside the repo); without it only the scanner page is checked. Also needs ./ocr and ./cdn/npm like billscan.js.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.', SRC = process.env.PPOCR || '';
  if (SRC) { fs.mkdirSync(path.join(DIR, 'ppocr'), { recursive: true }); for (const f of fs.readdirSync(SRC)) fs.copyFileSync(path.join(SRC, f), path.join(DIR, 'ppocr', f)); }
  const IMG = path.join(DIR, 'ppo-note.png'); const pg0 = await b.newPage({ viewport: { width: 900, height: 420 } });
  await pg0.setContent('<body style="font:40px Arial;margin:40px;color:#111;line-height:1.5">SARDINES 3 25.00 75.00<br>CORNED BEEF 1 45.50<br>TOTAL 120.50</body>'); await pg0.screenshot({ path: IMG }); await pg0.close();
  const run = async (init) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
    await ctx.addInitScript(init); const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1500); await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scText'); return { ctx, p }; };
  const base = () => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off');
    window.__OCR_CDN = location.origin + '/cdn/npm'; window.__OCR_TIMEOUT = 180000; };
  const scan = async (p) => { const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#scText')]); if (fc) await fc.setFiles(IMG);
    const t0 = Date.now(); await p.waitForSelector('#tsFull', { timeout: 240000 }).catch(() => {}); return { ms: Date.now() - t0, text: await p.inputValue('#tsFull').catch(() => ''), page: await p.textContent('#app').catch(() => '') }; };

  // 1) the scanner page names the 3 readers and where each is used (store wording: no vendor names)
  let { ctx, p } = await run(`(${base})(); window.__kwPpoOff = true;`);
  const card = await p.textContent('#scReaders').catch(() => '');
  T(/Printed text and neat writing/.test(card) && /Receipt Scan, Bills Scan, Text Scan/.test(card), 'scanner page: printed text → KELSON text reader, in Receipt, Bills and Text Scan', card);
  T(/Messy notebooks/.test(card) && /Notebook Scan/.test(card) && /Product photos and unsure letters/.test(card) && /Shelf Scan/.test(card), 'scanner page: messy notebooks → KELSON AI, product photos → KELSON photo reader', card);
  T(!/PP-OCR|Paddle|ONNX|TensorFlow|Gemma|Claude|Google/i.test(card), 'the store screen names no vendor or library', card);
  // 2) switched off: the basic reader reads, as before
  const off = await scan(p);
  T(/SARDINES|SARD/i.test(off.text) && !/KELSON text reader/.test(off.page), 'reader off: Text Scan uses the basic reader as before', off.text);
  await ctx.close();
  if (SRC) {
    // 3) on: printed text read by KELSON's text reader, offline, kept as read (no handwriting word fixes)
    ({ ctx, p } = await run(`(${base})(); window.__kwPpoBase = location.origin + '/ppocr/';`));
    const on = await scan(p); console.log(`text reader: ${on.ms} ms ${JSON.stringify(on.text)}`);
    T(/SARDINES 3 25\.00 75\.00/.test(on.text) && /CORNED BEEF 1 45\.50/.test(on.text) && /TOTAL 120\.50/.test(on.text), 'reader on: every printed line read right', on.text);
    T(/Read by the KELSON text reader on this phone \(offline\)/.test(on.page), 'says the KELSON text reader read it, offline');
    T(!(await p.isVisible('#tsFixes')), 'printed text is kept as read (no handwriting word fixes)');
    await ctx.close();
    // 4) a changed file is refused and the basic reader takes over
    ({ ctx, p } = await run(`(${base})(); window.__kwPpoBase = location.origin + '/ppocr-bad/';`));
    fs.mkdirSync(path.join(DIR, 'ppocr-bad'), { recursive: true }); for (const f of fs.readdirSync(path.join(DIR, 'ppocr'))) fs.copyFileSync(path.join(DIR, 'ppocr', f), path.join(DIR, 'ppocr-bad', f));
    fs.appendFileSync(path.join(DIR, 'ppocr-bad', 'det.onnx'), Buffer.from([0]));
    const bad = await scan(p);
    T(/SARD/i.test(bad.text) && !/KELSON text reader/.test(bad.page), 'a changed reader file is refused; the basic reader reads instead', bad.text);
    await ctx.close();
  } else console.log('NOTE PPOCR not set: the reading checks with KELSON\'s text reader were skipped');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `SOME FAILED (${fails})` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
