const { chromium } = require('playwright');
(async () => { const S = process.argv[2]; let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${S}/fx/blank.mjpeg`] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 860 }, permissions: ['camera'] });
  await ctx.addInitScript(() => { if (location.port === '8765') { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-scanner-url', 'http://localhost:8766/');
    window.__toasts = []; new MutationObserver(() => { const t = document.getElementById('toast'); if (t && !t.hidden && t.textContent && window.__toasts.at(-1) !== t.textContent) window.__toasts.push(t.textContent); }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); } });
  // get the product list once (as if opened from KWADERNO), then use the scanner on its own
  const k = await ctx.newPage(); await k.goto('http://localhost:8765/lock-test.html#home-logbook'); await k.waitForSelector('#lbScanner');
  const [pop] = await Promise.all([ctx.waitForEvent('page'), k.click('#lbScanner')]);
  await pop.waitForFunction(() => /products known/.test(document.getElementById('lbState')?.textContent || ''), null, { timeout: 15000 });
  await pop.setInputFiles('#lbFile', `${S}/logbook-Caveat.png`); await pop.click('#lbKind-sale'); await pop.waitForSelector('#lbRows', { timeout: 120000 });
  await pop.waitForFunction(() => /saved on this phone/.test(document.getElementById('lbState')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
  check('after the first use: "Reader saved on this phone (works offline)"', /saved on this phone/.test(await pop.locator('#lbState').innerText()), await pop.locator('#lbState').innerText());
  await pop.close();
  // standalone (no KWADERNO, as if from the home screen), with a return link to the local KWADERNO test page
  const s = await ctx.newPage(); s.on('pageerror', (e) => errors.push(e.message));
  const ret = encodeURIComponent('http://localhost:8765/lock-test.html#scan-stock-');
  await s.goto('http://localhost:8766/?mode=logbook&return=' + ret); await s.waitForSelector('#lbCam:not([hidden])');
  await s.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 10000 }).catch(() => {});
  // NO INTERNET from here
  await ctx.setOffline(true);
  await s.reload(); await s.waitForSelector('#lbCam:not([hidden])', { timeout: 15000 }).catch(() => {});
  check('offline: the scanner app still opens (Logbook)', await s.locator('#lbCam').isVisible().catch(() => false));
  const t0 = Date.now();
  await s.setInputFiles('#lbFile', `${S}/logbook-Kalam.png`).catch(() => {}); await s.click('#lbKind-sale').catch(() => {});
  const ok = await s.waitForSelector('#lbRows', { timeout: 120000 }).then(() => true, () => false);
  const n = ok ? await s.evaluate(() => [...document.querySelectorAll('#lbRows select')].filter((x) => x.value).length) : 0;
  const err = await s.evaluate(() => document.querySelector('.lb-review .warn')?.textContent || '');
  check(`offline: handwriting read on the phone (${n} lines matched, ${((Date.now() - t0) / 1000).toFixed(1)} s)`, ok && n >= 5 && !/couldn't load/.test(err), err);
  await s.click('#lbSend');
  await s.waitForTimeout(300);
  check('offline: page kept on the phone ("1 waiting")', /1 waiting/.test(await s.locator('#lbPendTxt').innerText()));
  await s.screenshot({ path: S + '/lb-offline.png' });
  // back online: send the waiting page → KWADERNO opens and saves it
  await ctx.setOffline(false);
  await s.click('#lbPendBtn'); await s.waitForSelector('#lbSheet .hist a');
  await s.click('#lbSheet .hist a');
  await s.waitForURL(/lock-test\.html/, { timeout: 15000, waitUntil: 'commit' }).catch(() => {});
  await s.waitForFunction(() => window.__toasts && window.__toasts.some((t) => /Saved \d+ item\(s\) as sales/.test(t)), null, { timeout: 15000 }).catch(() => {});
  const t = await s.evaluate(() => window.__toasts || []).catch(() => []);
  check(`back online: "Send" opens KWADERNO and the page is saved (${t.join(' | ')})`, t.some((x) => /Saved \d+ item\(s\) as sales/.test(x)));
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? [...new Set(errors)].join('; ') : 'none'}`); await b.close(); })();
