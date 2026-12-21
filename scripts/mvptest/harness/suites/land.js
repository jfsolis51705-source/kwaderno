const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, colorScheme: 'dark' });
  await c.addInitScript(() => { if (!sessionStorage.getItem('i')) { sessionStorage.setItem('i', 1); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-stockalert', '0'); } window.__kwCloudStoreForTests = true; });
  const q = await c.newPage(); await q.goto('http://localhost:8765/lock-test.html#sell'); await q.waitForTimeout(2500);
  await q.click('text=Switch to phone landscape view').catch(() => {}); await q.waitForTimeout(1500);
  await q.evaluate(async () => { const imgs = [...document.querySelectorAll('img')]; await Promise.all(imgs.map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 4000); }))); });
  await q.click('button:has-text("Personal care")').catch(() => {}); await q.waitForTimeout(800); const tl = q.locator('.ptile, .pgrid button'); for (const k of [0, 1, 1]) await tl.nth(k).click().catch(() => {}); await q.waitForTimeout(600); console.log(await q.evaluate(() => [...document.querySelectorAll('.ptile img, .pgrid img')].slice(0, 6).map((i) => i.naturalWidth + ':' + (i.getAttribute('src') || '').slice(0, 40))));
  const t = document = null; await q.screenshot({ path: 'land-sell.jpg', type: 'jpeg', quality: 78 }); await b.close(); })();
