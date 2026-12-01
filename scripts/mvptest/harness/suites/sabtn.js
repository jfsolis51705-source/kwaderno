const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + g)); if (!c) fails++; };
  for (const [page, want] of [['phone-test.html', true], ['merchant-test.html', false]]) { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', (e) => errs.push(page + ': ' + e.message));
    await p.goto('http://localhost:8765/' + page + '#home'); await p.waitForTimeout(2500); const vis = await p.locator('#saBtn').isVisible();
    T(vis === want, `${page}: Super Admin button ${want ? 'shown to owner' : 'hidden from others'}`, vis);
    if (want) { await p.locator('#saBtn').click(); await p.waitForTimeout(1500); T(/#admin/.test(p.url()) && (await p.locator('#storeName').innerText()) === 'KELSON Super Admin', 'button opens Super Admin'); T(/My store/.test(await p.locator('#saBtn').innerText()), 'and offers the way back'); }
    await p.close(); }
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); })();
