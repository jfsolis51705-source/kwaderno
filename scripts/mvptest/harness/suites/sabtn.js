// Super Admin is for the developers and the company owner, not the store app (owner's decision, 2026-12-15): no floating
// Super Admin button on the store screens, even for the owner's own account; inside the Super Admin screens (#admin, on a
// computer) the button shows as "🏪 My store" and takes them back. Others never see it.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + g)); if (!c) fails++; };
  for (const [page, owner] of [['phone-test.html', true], ['merchant-test.html', false]]) { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', (e) => errs.push(page + ': ' + e.message));
    await p.goto('http://localhost:8765/' + page + '#home'); await p.waitForTimeout(2500);
    T(!(await p.locator('#saBtn').isVisible()), `${page}: no Super Admin button in the store app`);
    if (owner) { await p.goto('http://localhost:8765/' + page + '#admin'); await p.waitForTimeout(2000);
      T((await p.locator('#storeName').innerText().catch(() => '')) === 'KELSON Super Admin', 'the owner can still open the Super Admin screens on a computer (#admin)');
      T(await p.locator('#saBtn').isVisible() && /My store/.test(await p.locator('#saBtn').innerText()), 'inside Super Admin the button says "My store"');
      await p.locator('#saBtn').click(); await p.waitForTimeout(1500);
      T(!/#admin/.test(p.url()) && !(await p.locator('#saBtn').isVisible()), '"My store" goes back to the store, and the button is gone again'); }
    await p.close(); }
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); })();
