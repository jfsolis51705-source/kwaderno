const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { try { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); } catch {} });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(10000);
  await p.goto('http://localhost:8765/phone-test.html#sell'); await p.waitForTimeout(8000); // the list downloads in the background
  console.log('online: unknown barcodes are looked up on demand');
  for (const [code, want] of [['4800024555533', /spaghetti sauce/i], ['8994963003913', /indomie/i]]) {
    const s = p.locator('#sellSearch, input[type=search]').first(); await s.fill(code); await s.press('Enter'); await p.waitForTimeout(900);
    const dlgTxt = await p.locator('dialog[open] #unknownCode').innerText().catch(() => '');
    if (!dlgTxt) { console.log('no unknown dialog for', code, '(already in products?)'); await p.keyboard.press('Escape').catch(() => {}); continue; }
    const g = await p.locator('dialog[open] #ubGs1').innerText().catch(() => '');
    T(want.test(g) && /KELSON's product list/.test(g), `offline barcode ${code} → "${g.split('\n')[0]}"`, dlgTxt);
    await p.locator('dialog[open] #unknownCode button', { hasText: /Add as a new product/ }).click(); await p.waitForSelector('#pf-name');
    const name = await p.inputValue('#pf-name'), bc = await p.inputValue('#pf-code');
    T(want.test(name) && bc === code, `new product form filled: "${name}", barcode ${bc}`);
    await p.evaluate(() => { location.hash = 'sell'; }); await p.waitForTimeout(600);
  }
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); })();
