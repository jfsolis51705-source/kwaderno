const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 420, height: 900 }, colorScheme: 'dark' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); window.__kwCloudStoreForTests = true; });
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForSelector('#aiQ'); await p.waitForTimeout(2500);
  for (const q of ['how to paint my store', 'ano gagawin sa utang na hindi binabayaran', 'magkano 555 tuna']) { await p.fill('#aiQ', q); await p.press('#aiQ', 'Enter'); await p.waitForTimeout(250);
    const opts = await p.locator('.didyou button').allInnerTexts(); console.log(q, '→', opts.map((s) => s.replace(/\s+/g, ' '))); }
  const col = await p.evaluate(() => { const b = document.querySelector('.didyou button'); const s = getComputedStyle(b); return [s.color, s.backgroundColor]; }); console.log('colors', col);
  await p.locator('.didyou').screenshot({ path: 'didyou.png' });
  await p.locator('.didyou button').first().click(); await p.waitForTimeout(250);
  console.log('clicked →', (await p.evaluate(() => document.getElementById('aiQ').closest('section').querySelector('h3')?.textContent)));
  console.log('errors', errs); await b.close(); })();
