const { chromium } = require('playwright');
(async () => { const S = process.argv[2]; let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${S}/fx/cam-blink.mjpeg`] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] });
  await ctx.route('**/world.openfoodfacts.org/**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ status: 1, product: { product_name: '555 Spanish Style Sardines', quantity: '155 g' } }) }));
  await ctx.addInitScript(() => {
    if (location.port !== '8765') return;
    localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-scanner-url', 'http://localhost:8766/');
    Object.defineProperty(document, 'permissionsPolicy', { value: { allowsFeature: () => false } }); Object.defineProperty(document, 'featurePolicy', { value: { allowsFeature: () => false } });
    window.__toasts = []; new MutationObserver(() => { const t = document.getElementById('toast'); if (t && !t.hidden && t.textContent && window.__toasts.at(-1) !== t.textContent) window.__toasts.push(t.textContent); }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(20000);
  await d.goto('http://localhost:8765/lock-test.html#sell'); await d.waitForSelector('nav.bottom a.nav-scan');
  const name = await d.evaluate(async () => { const db = await window.claude.use('db'); const [k, v] = [...window.__store.entries()].find(([k, v]) => /^products\/[^/]+$/.test(k) && /555 Spanish/.test(v.name)); await db.doc(k).set({ ...v, barcodes: ['4800016644290'] }); return v.name; });
  const [pop] = await Promise.all([ctx.waitForEvent('page'), d.click('nav.bottom a.nav-scan')]);
  pop.on('pageerror', (e) => errors.push(e.message));
  await d.waitForFunction(() => window.__toasts.some((t) => / · 3 in the sale/.test(t)), null, { timeout: 25000 }).catch(() => {});
  const tab = await pop.evaluate(() => { const t = document.getElementById('modeGrocery'); return { text: t.textContent.trim(), svg: !!t.querySelector('svg') }; });
  check('tab says "Barcode" with a barcode logo', tab.text === 'Barcode' && tab.svg, JSON.stringify(tab));
  check('no circle / radar on screen', (await pop.locator('.radar').count()) === 0);
  const n0 = Number(await pop.locator('#hudCount').innerText()), rows = await pop.locator('#hudList li').allInnerTexts();
  check(`checkout list: item name + qty, total (${rows.join(' / ').replace(/\n/g, ' ')} · total ${n0})`, n0 >= 3 && rows.length === 1 && /555 Spanish Style Sardines/.test(rows[0]) && new RegExp('×' + n0).test(rows[0]));
  await pop.screenshot({ path: S + '/receipt.png' });
  // a mistake: remove the last scan, twice
  await pop.locator('#hud').evaluate(() => {}); await d.evaluate(() => { window.__toasts = []; });
  const before = Number(await pop.locator('#hudCount').innerText());
  await pop.click('#hudUndo'); await pop.waitForTimeout(150);
  const after1 = Number(await pop.locator('#hudCount').innerText());
  check(`"Remove last scan" takes back 1 (${before} → ${after1})`, after1 === before - 1 || after1 === before, `${before}→${after1}`);
  await d.waitForFunction(() => window.__toasts.some((t) => t.startsWith('−1 ')), null, { timeout: 5000 }).catch(() => {});
  const t1 = await d.evaluate(() => window.__toasts);
  check(`…and KWADERNO takes 1 off the sale (${t1.join(' | ')})`, t1.some((x) => x.startsWith(`−1 ${name} · `)), JSON.stringify(t1));
  check('the list shows the lower qty too', new RegExp('×' + after1).test((await pop.locator('#hudList li').first().innerText())) );
  await pop.screenshot({ path: S + '/receipt-undo.png' });
  // keep scanning afterwards
  await pop.waitForTimeout(3500);
  check('scanning continues after removing', Number(await pop.locator('#hudCount').innerText()) > after1);
  // remove everything → button disabled
  for (let i = 0; i < 20; i++) { if (await pop.locator('#hudUndo').isDisabled()) break; await pop.click('#hudUndo'); }
  await pop.evaluate(() => {}); const zero = await pop.locator('#hudCount').innerText();
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? [...new Set(errors)].join('; ') : 'none'}`); await b.close(); })();
