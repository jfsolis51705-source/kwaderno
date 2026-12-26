// 📷 Shelf Scan online (owner, 2026-12-24: "Super slow"; "No don't use Claude"): without KELSON AI on the phone, the parts go only to
// KELSON's Gemma 4 readers (kwReadServer.shelf, kind "shelf"), 3 at a time; Claude (window.claude sample) is never asked; when the
// reader doesn't answer, the phone's offline quick check is used instead.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const IMG = path.join(process.argv[2] || '.', 'fake-receipt.png');
  const run = async (fail, sure) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(([fail, sure]) => { if (sure) window.__kwShelfPhotoStub = async () => ['Ligo Sardines', '555 Tuna', 'Argentina Corned Beef'].map((name, i) => ({ key: 'pf:' + i, name, read: name, p: null, sku: null, facings: 2, count: 2, boxes: [[0.1 + i * 0.3, 0.2, 0.2, 0.2]], score: 0.9 }));
      else window.__kwShelfPhotoStub = async () => []; localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai-ok', '1');
      window.__kwShelfOnline = true; window.__calls = []; window.__live = 0; window.__peak = 0; window.__claude = 0;
      window.kwReadServer = { status: () => 'ready', check: async () => true, gemma: () => true, gemmaReady: async () => true,
        shelf: async (prompt, img) => { window.__calls.push(img?.size || 0); window.__live++; window.__peak = Math.max(window.__peak, window.__live);
          await new Promise((r) => setTimeout(r, 1500)); window.__live--; if (fail) throw { code: 'error', message: 'off' }; return [{ shelf: 1, n: 0, name: 'Argentina Corned Beef', category: 'Canned meat', count: 6, price: '45', box_2d: [100, 100, 300, 400] }, { shelf: 2, n: 0, name: '555 Tuna Adobo', category: 'Canned tuna', count: 8, box_2d: [500, 100, 700, 400] }]; } };
    }, [fail, sure]);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(20000);
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
    await p.evaluate(() => { const use = window.claude.use; window.claude.use = async (n) => (n === 'sample' ? Object.assign(async () => { window.__claude++; return { text: '[]' }; }, { json: async () => { window.__claude++; return []; }, limits: async () => ({ images: true }) }) : use(n)); });
    await p.locator('.app', { hasText: 'Scanner' }).click(); await p.click('#scShelf'); await p.waitForSelector('#ssCard');
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#ssTake')]); await fc.setFiles(IMG);
    if (await p.locator('#scanAiYes').count()) await p.click('#scanAiYes');
    const t0 = Date.now(); await p.waitForFunction(() => !document.getElementById('ssReading'), null, { timeout: 180000 }).catch(() => {});
    const r = await p.evaluate(() => ({ smartBtn: !!document.getElementById('ssSmart'), s1: document.getElementById('ssStep1')?.textContent || '', s2: document.getElementById('ssStep2')?.textContent || '', tiers: [...document.querySelectorAll('#ssShelves .ssTier')].map((e) => e.textContent).filter(Boolean).join('|'), cats: [...document.querySelectorAll('#ssShelves .ssCat')].map((e) => e.textContent).join('|'), price: document.querySelector('.ss-price')?.textContent || '', calls: window.__calls.length, peak: window.__peak, claude: window.__claude, err: document.querySelector('.view')?.innerText.slice(0, 400) }));
    r.ms = Date.now() - t0; await ctx.close(); return r; };
  const a = await run(false);
  T(a.calls === 1 && a.peak === 1, `the whole photo goes to KELSON's online reader in ONE read (${a.calls} read) (owner 2026-12-25: "Super duper slow")`, JSON.stringify(a));
  T(a.claude === 0, 'Claude is never asked', JSON.stringify(a));
  T(a.tiers === 'Top rack|Bottom rack' && a.cats === 'Canned meat|Canned tuna', 'the table shows Tier and Category per shelf (owner, 2026-12-25)', JSON.stringify(a));
  T(/45/.test(a.price), 'the shelf tag price shows on the product', a.price);
  T(a.ms < 3000, `one read only (${(a.ms / 1000).toFixed(1)} s; the reader takes 1.5 s)`, a.ms);
  const f = await run(true);
  T(f.claude === 0 && f.calls === 1, 'when the reader fails, Claude is still never asked', JSON.stringify(f));
  T(!/Looking at part/.test(f.err || ''), 'it then falls back to the offline quick check (or says to try later)', f.err);
  const k = await run(false, true);
  T(k.calls === 1 && /SKU universe: 3/.test(k.s1) && /Smart AI/.test(k.s2), 'step 1 SKU universe on the phone, then step 2 the smart AI; both results shown (owner 2026-12-26: "sku universe 1st then smart ai")', JSON.stringify(k));
  T(a.calls === 1 && /SKU universe: 0/.test(a.s1), 'nothing found on the phone → the smart AI still reads it', JSON.stringify(a));
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0); })();
