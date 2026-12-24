// 📷 Shelf Scan online (owner, 2026-12-24: "Super slow"; "No don't use Claude"): without KELSON AI on the phone, the parts go only to
// KELSON's Gemma 4 readers (kwReadServer.shelf, kind "shelf"), 3 at a time; Claude (window.claude sample) is never asked; when the
// reader doesn't answer, the phone's offline quick check is used instead.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const IMG = path.join(process.argv[2] || '.', 'fake-receipt.png');
  const run = async (fail) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((fail) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai-ok', '1');
      window.__calls = []; window.__live = 0; window.__peak = 0; window.__claude = 0;
      window.kwReadServer = { status: () => 'ready', check: async () => true, gemma: () => true, gemmaReady: async () => true,
        shelf: async (prompt, img) => { window.__calls.push(img?.size || 0); window.__live++; window.__peak = Math.max(window.__peak, window.__live);
          await new Promise((r) => setTimeout(r, 1500)); window.__live--; if (fail) throw { code: 'error', message: 'off' }; return [{ n: 1, name: 'x', facings: 2, box_2d: [100, 100, 600, 400] }]; } };
    }, fail);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(20000);
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
    await p.evaluate(() => { const use = window.claude.use; window.claude.use = async (n) => (n === 'sample' ? Object.assign(async () => { window.__claude++; return { text: '[]' }; }, { json: async () => { window.__claude++; return []; }, limits: async () => ({ images: true }) }) : use(n)); });
    await p.locator('.app', { hasText: 'Scanner' }).click(); await p.click('#scShelf'); await p.waitForSelector('#ssCard');
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#ssTake')]); await fc.setFiles(IMG);
    if (await p.locator('#scanAiYes').count()) await p.click('#scanAiYes');
    const t0 = Date.now(); await p.waitForFunction(() => !document.getElementById('ssReading'), null, { timeout: 180000 }).catch(() => {});
    const r = await p.evaluate(() => ({ calls: window.__calls.length, peak: window.__peak, claude: window.__claude, err: document.querySelector('.view')?.innerText.slice(0, 400) }));
    r.ms = Date.now() - t0; await ctx.close(); return r; };
  const a = await run(false);
  T(a.calls >= 4 && a.peak === 3, `the parts go to KELSON's Gemma 4 reader 3 at a time (${a.calls} parts, ${a.peak} at once)`, JSON.stringify(a));
  T(a.claude === 0, 'Claude is never asked', JSON.stringify(a));
  T(a.ms < a.calls * 1500, `faster than one by one (${(a.ms / 1000).toFixed(1)} s for ${a.calls} parts of 1.5 s each)`, a.ms);
  const f = await run(true);
  T(f.claude === 0 && f.calls >= 4, 'when the reader fails, Claude is still never asked', JSON.stringify(f));
  T(!/Looking at part/.test(f.err || ''), 'it then falls back to the offline quick check (or says to try later)', f.err);
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0); })();
