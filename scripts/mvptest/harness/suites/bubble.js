// The helper on the phone screen (Android app bridge, stubbed here): Settings switch, permission, the list it gets,
// a half-screen pop when an item newly runs low, and no money or customer data in what it gets.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-demo', '0');
    window.__bub = { draw: false, on: true, calls: [], asked: 0 };
    window.KelsonBubble = { canDraw: () => window.__bub.draw, enabled: () => window.__bub.on, setEnabled: (v) => { window.__bub.on = v; }, askPermission: () => { window.__bub.asked++; }, update: (j, f) => window.__bub.calls.push({ j: JSON.parse(j), f }) }; });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(8000);
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('nav.apps'); await d.waitForTimeout(2500);
  check('offers the phone-screen helper once', (await d.locator('#bubbleOffer').count()) === 1);
  await d.getByRole('button', { name: 'Allow', exact: true }).click();
  check('Allow opens the phone\'s permission screen', (await d.evaluate(() => window.__bub.asked)) === 1);
  const st = await d.evaluate(() => window.__bub.calls.at(-1));
  check('it gets the low-stock list', st && st.j.count > 0 && st.j.lines.length > 0 && st.j.route === 'products-checklist', JSON.stringify(st));
  check('no money or customer names in it', st && !/₱|Rp|utang|credit/i.test(JSON.stringify(st.j.lines) + st.j.title), JSON.stringify(st && st.j.lines));
  await d.reload(); await d.waitForTimeout(2000);
  check('offer not repeated', (await d.locator('#bubbleOffer').count()) === 0);
  await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForSelector('#bubbleCard');
  check('Settings: no permission yet → Allow button', (await d.locator('#bubbleAllow').count()) === 1);
  await d.evaluate(() => { window.__bub.draw = true; window.__kwBubbleBack(); }); await d.waitForTimeout(300);
  check('back from the permission screen: switch is on', await d.isChecked('#bubbleOn'));
  await d.uncheck('#bubbleOn'); check('switch turns it off', (await d.evaluate(() => window.__bub.on)) === false);
  await d.check('#bubbleOn'); check('and on again', (await d.evaluate(() => window.__bub.on)) === true);
  // an item newly runs low → a "fresh" update (the phone pops the half-screen list if KELSON isn't on screen)
  const n0 = await d.evaluate(() => window.__bub.calls.filter((c) => c.f).length);
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForTimeout(800);
  await d.evaluate(async () => { const db = await window.claude.use('db'); const [k, v] = [...window.__store.entries()].find(([k, v]) => /^products\/[^/]+$/.test(k) && !v.archived && (v.reorder || 0) > 0 && !document.body.innerText.includes(v.name + ' —'));
    const id = k.split('/')[1]; await db.doc('moves/drain1').set({ productId: id, kind: 'adjust', qty: -9999, at: new Date().toISOString(), reason: 'test' }); });
  await d.waitForTimeout(2500);
  const fr = await d.evaluate(() => window.__bub.calls.filter((c) => c.f));
  check('a newly low item sends a pop-up to the phone screen', fr.length > n0, JSON.stringify(fr.at(-1)));
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? [...new Set(errors)].join('; ') : 'none'}`); await b.close(); })();
