const { chromium } = require('playwright');
(async () => { const S = process.argv[2], font = process.argv[3] || 'Caveat'; let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${S}/fx/blank.mjpeg`] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, permissions: ['camera'] });
  await ctx.addInitScript(() => {
    if (location.port !== '8765') return;
    localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-scanner-url', 'http://localhost:8766/');
    window.__toasts = []; new MutationObserver(() => { const t = document.getElementById('toast'); if (t && !t.hidden && t.textContent && window.__toasts.at(-1) !== t.textContent) window.__toasts.push(t.textContent); }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push('kw: ' + e.message)); d.setDefaultTimeout(20000);
  await d.goto('http://localhost:8765/lock-test.html#home-logbook'); await d.waitForSelector('#lbScanner');
  const stock = process.argv[4] === 'stock';
  if (stock) { await d.locator('[role=radio]', { hasText: 'Stock in' }).first().click(); await d.waitForTimeout(200); }
  check('KWADERNO Logbook: main button "Scan the page (works offline)"', /works offline/.test(await d.locator('#lbScanner').innerText()));
  const [pop] = await Promise.all([ctx.waitForEvent('page'), d.click('#lbScanner')]);
  pop.on('pageerror', (e) => errors.push('scan: ' + e.message)); pop.setDefaultTimeout(20000);
  await pop.waitForSelector('#lbCam:not([hidden])');
  await pop.waitForFunction(() => /products known/.test(document.getElementById('lbState')?.textContent || ''), null, { timeout: 10000 }).catch(() => {});
  const st = await pop.locator('#lbState').innerText();
  check(`scanner opens in Logbook mode and gets the store's products (${st})`, /\d+ of your products known/.test(st), st);
  await pop.screenshot({ path: S + '/lb-cam.png' });
  const t0 = Date.now();
  await pop.setInputFiles('#lbFile', `${S}/logbook-${font}.png`);
  await pop.waitForSelector('#lbKind-sale'); await pop.click(stock ? '#lbKind-stock' : '#lbKind-sale');
  await pop.waitForSelector('#lbRows', { timeout: 120000 });
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  const rows = await pop.evaluate(() => [...document.querySelectorAll('#lbRows li')].map((li) => ({ raw: li.querySelector('.lb-raw')?.textContent || '', prod: li.querySelector('select')?.selectedOptions[0]?.textContent || '', qty: li.querySelector('.lb-qty')?.value, amt: li.querySelector('.lb-amt')?.value, cls: li.className })));
  console.log(`[${font}] read in ${secs}s:`); for (const r of rows) console.log(`   ${r.raw.padEnd(36)} → ${r.prod} × ${r.qty} ₱${r.amt}  (${r.cls})`);
  const matched = rows.filter((r) => r.prod && !r.prod.startsWith('?') && !/Choose/.test(r.prod)).length;
  check(`${matched} of ${rows.length} lines matched to products`, matched >= 4, matched);
  await pop.screenshot({ path: S + `/lb-review-${font}.png`, fullPage: true });
  // skip lines without a product, then send
  await pop.evaluate(() => document.querySelectorAll('#lbRows li.open .lb-x').forEach((b) => b.click()));
  await pop.waitForTimeout(200);
  const salesBefore = await d.evaluate(() => [...window.__store.keys()].filter((k) => /^sales\//.test(k)).length);
  await pop.click('#lbSend');
  if (stock) {
    await d.waitForFunction(() => window.__toasts.some((t) => /Saved \d+ item\(s\) as stock-in/.test(t)), null, { timeout: 10000 }).catch(() => {});
    const moves = await d.evaluate(() => [...window.__store.values()].filter((v) => v && v.source === 'logbook' && v.kind === 'stock_in').length);
    check(`Stock-in chosen in KWADERNO → saved as stock-in (${moves} stock-in lines)`, moves === matched, JSON.stringify(await d.evaluate(() => window.__toasts)));
    console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? [...new Set(errors)].join('; ') : 'none'}`); await b.close(); return;
  }
  await d.waitForFunction(() => window.__toasts.some((t) => /Saved \d+ item\(s\) as sales/.test(t)), null, { timeout: 10000 }).catch(() => {});
  const sale = await d.evaluate(() => [...window.__store.entries()].filter(([k, v]) => /^sales\//.test(k) && v.source === 'logbook').map(([k, v]) => v).pop());
  check(`sent to KWADERNO → saved as a sale (${sale ? sale.lines.length + ' lines, ' + sale.lines.map((l) => l.qty + '× ' + l.name).join(', ') : 'none'})`, !!sale && sale.lines.length === matched, JSON.stringify(await d.evaluate(() => window.__toasts)));
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? [...new Set(errors)].join('; ') : 'none'}`); await b.close(); })();
