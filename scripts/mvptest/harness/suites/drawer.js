const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ ...devices['Pixel 7 landscape'] }); await ctx.addInitScript(() => localStorage.setItem('kw-lang', 'en'));
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
  const cdp = await ctx.newCDPSession(d);
  const swipe = async (x0, x1, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y }] }); for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 6, y }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await d.waitForTimeout(350); };
  const open = () => d.evaluate(() => document.querySelector('.sd-wrap')?.classList.contains('open'));
  const r = await d.evaluate(() => ({ head: !!document.querySelector('.sell-head'), acts: [...document.querySelectorAll('.pos-acts')].filter((x) => x.offsetParent && !x.closest('.sd-panel')).length, tileTop: Math.round(document.querySelector('.tile').getBoundingClientRect().top), tab: !!document.querySelector('.sd-tab'), wide: document.documentElement.scrollWidth > innerWidth }));
  check(`photos fill the screen: no title row or button row (first photo at ${r.tileTop}px)`, !r.head && r.acts === 0 && r.tileTop < 200 /* the POS hours bar sits above the photos (2026-12-21) */ && r.tab && !r.wide, JSON.stringify(r));
  await d.screenshot({ path: process.argv[2] + '/drawer-closed.png' });
  await swipe(700, 380, 260); check('swipe left opens the side panel', await open());
  const p = await d.evaluate(() => { const pn = document.querySelector('.sd-panel').getBoundingClientRect(); return { x: Math.round(pn.x), w: Math.round(pn.width), btns: document.querySelectorAll('.sd-panel .pos-acts .btn').length, search: !!document.querySelector('.sd-panel #sellSearch') }; });
  check('panel has Scan, Photo, Custom item, Bills, Product and search', p.btns === 5 && p.search && p.x + p.w <= 916, JSON.stringify(p));
  await d.screenshot({ path: process.argv[2] + '/drawer-open.png' });
  await d.fill('#sellSearch', 'tuna'); await d.waitForTimeout(250);
  check('searching filters the photos', (await d.locator('.tile').count()) < 50 && await open());
  await swipe(400, 800, 200); check('swipe right closes it', !(await open()));
  check('the filter stays after closing', (await d.locator('.tile').count()) < 50);
  await d.locator('.sd-tab').click(); await d.waitForTimeout(350); check('the edge tab opens it too', await open());
  await d.locator('.sd-back').click({ position: { x: 50, y: 150 } }); await d.waitForTimeout(300); check('tapping outside closes it', !(await open()));
  await d.locator('.sd-tab').click(); await d.waitForTimeout(300); await d.fill('#sellSearch', ''); await d.locator('.sd-back').click({ position: { x: 50, y: 150 } }); await d.waitForTimeout(300);
  const code = await d.evaluate(async () => { const db = await window.claude.use('db'); const [k, v] = [...window.__store.entries()].find(([k, v]) => /^products\/[^/]+$/.test(k) && !v.archived); await db.doc(k).set({ ...v, barcodes: ['4800016644290'] }); return '4800016644290'; }); await d.waitForTimeout(300);
  await d.keyboard.type(code); await d.keyboard.press('Enter'); await d.waitForTimeout(600);
  const after = await d.evaluate(() => ({ cart: [...document.querySelectorAll('button')].map((b) => b.innerText).find((t) => /item\(s\)|🛒 \d/.test(t)) || '', pop: !!document.querySelector('.scanpop, .scan-pop, [class*=scanpop]') }));
  check('USB scanner typing with the panel closed opens it and adds the item', await open() && (/[1-9]/.test(after.cart) || after.pop), JSON.stringify(after));
  await d.locator('.sd-back').click({ position: { x: 50, y: 150 } }); await d.waitForTimeout(300);
  check('the cart bar still shows for checkout', await d.locator('.mobile-cart').isVisible());
  const before = Number(await d.locator('.tile').nth(3).locator('.inq').innerText()); await d.locator('.tile').nth(3).click(); await d.waitForTimeout(200); check('tapping a photo still adds it', Number(await d.locator('.tile').nth(3).locator('.inq').innerText()) === before + 1);
  // other layouts unchanged
  for (const [name, o] of [['portrait', devices['Pixel 7']], ['tablet', { viewport: { width: 1180, height: 820 } }]]) {
    const c2 = await b.newContext(o); await c2.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'tablet-land'); }); const e = await c2.newPage(); await e.goto('http://localhost:8765/phone-test.html#sell'); await e.waitForSelector('.tile');
    check(`${name}: ${name === 'tablet' ? 'desktop-style POS: no side panel, the cart on the right' : 'no side panel'}`, !(await e.locator('.sd-wrap').count()) && (name !== 'tablet' || await e.locator('.cart.desktop').isVisible())); await c2.close(); }
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();
