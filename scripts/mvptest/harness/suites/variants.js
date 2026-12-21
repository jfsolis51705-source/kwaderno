const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); window.__kwCloudStoreForTests = true; });
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForSelector('#aiQ'); await p.waitForTimeout(12000);
  for (const q of ['coke price update', 'magkano ang coke']) { await p.fill('#aiQ', q); await p.press('#aiQ', 'Enter'); await p.waitForTimeout(200);
    const t = await p.evaluate(() => document.getElementById('aiQ').closest('section').innerText.replace(/\s+/g, ' ')); console.log('\n>', q, '→', t.slice(t.indexOf('Question:') + 10, t.indexOf('Question:') + 520)); }
  console.log('errors', errs); await b.close(); })();
