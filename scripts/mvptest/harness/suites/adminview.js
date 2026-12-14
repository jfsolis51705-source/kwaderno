const { chromium, devices } = require('playwright'); const SP = process.argv[2];
(async () => { const b = await chromium.launch(); const errors = [];
  // store app on a phone: no Super Admin entry
  const p = await (await b.newContext(devices['Pixel 7'])).newPage(); p.on('pageerror', (e) => errors.push(e.message));
  await p.goto('file://' + SP + '/phone-test.html#phone'); await p.waitForSelector('text=Magandang araw');
  console.log('store phone: admin button', await p.locator('text=Super-Admin').count(), '| directory text', await p.locator('text=Directory').count());
  // Super Admin on a phone
  await p.goto('file://' + SP + '/phone-test.html#admin'); await p.waitForSelector('text=All stores'); await p.waitForTimeout(500);
  console.log('admin phone: layout', await p.evaluate(() => document.documentElement.dataset.layout), 'overflow', await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), 'bottom nav visible', await p.locator('nav.bottom').isVisible());
  await p.screenshot({ path: SP + '/admin-phone.png' });
  for (const t of ['audit', 'directory', 'products', 'visual', 'library']) { await p.goto('file://' + SP + '/phone-test.html#admin-' + t); await p.waitForTimeout(400); const o = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (o) console.log('OVERFLOW on', t); }
  await p.goto('file://' + SP + '/phone-test.html#admin-audit'); await p.waitForTimeout(500); await p.screenshot({ path: SP + '/admin-phone-audit.png', fullPage: true });
  // Super Admin on desktop: toggle to phone frame and back
  const d = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage(); d.on('pageerror', (e) => errors.push(e.message));
  await d.goto('file://' + SP + '/phone-test.html#admin-desktop'); await d.waitForSelector('text=All stores');
  console.log('admin desktop layout', await d.evaluate(() => document.documentElement.dataset.layout), 'toggle', await d.locator('#layoutToggle').textContent());
  await d.click('#layoutToggle'); await d.waitForTimeout(200);
  console.log('after toggle', await d.evaluate(() => document.documentElement.dataset.layout), await d.locator('#phone').evaluate((e) => getComputedStyle(e).borderTopWidth));
  await d.screenshot({ path: SP + '/admin-desktop-phoneframe.png' });
  await d.goto('file://' + SP + '/phone-test.html#desktop'); await d.waitForTimeout(400);
  console.log('store desktop layout', await d.evaluate(() => document.documentElement.dataset.layout), 'admin button', await d.locator('text=Super-Admin').count());
  // 1,000 stores
  const t0 = Date.now(); const big = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage(); big.on('pageerror', (e) => errors.push(e.message));
  await big.goto('file://' + SP + '/big-test.html#admin-desktop'); await big.waitForSelector('text=All stores');
  await big.waitForFunction(() => /Stores \(1\d{3}\)/.test(document.body.innerText), null, { timeout: 30000 });
  console.log('1000 stores: first render ms', Date.now() - t0, '| title', (await big.locator('h2:has-text("Stores (")').textContent()));
  for (const t of ['products', 'audit', '']) { const s = Date.now(); await big.goto('file://' + SP + '/big-test.html#admin' + (t ? '-' + t : '')); await big.waitForTimeout(100); await big.waitForLoadState('load'); console.log('tab', t || 'stores', 'ms', Date.now() - s); }
  const s1 = Date.now(); await big.fill('#admSearch', 'Culiat'); console.log('search ms', Date.now() - s1, (await big.locator('h2:has-text("Stores (")').textContent()));
  console.log('errors', errors.length ? errors : 'none'); await b.close(); })().catch((e) => { console.error(e.message.split('\n').slice(0, 5).join('\n')); process.exit(1); });
