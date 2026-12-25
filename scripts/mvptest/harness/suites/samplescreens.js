// 🧪 Sample screens (owner, 2026-12-25: "sample icons goes here … when click this will show"): Home → Inventory (sample) and
// HR design (sample) open the design previews inside the app (made-up data, labelled Next); ‹ Home in the preview goes back.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { try { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); } catch { /* the sample screen's sandboxed frame has no storage */ } });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(2500);
  const t = await d.locator('nav.apps').innerText();
  T(/Inventory \(sample\)/.test(t) && /HR design \(sample\)/.test(t) && /Store settings/.test(t) && /(^|\n)HR(\n|$)/.test(t), 'Home has both sample icons, HR and Store settings kept', t.replace(/\n/g, ' | '));
  await d.locator('nav.apps button', { hasText: 'Inventory (sample)' }).click(); await d.waitForTimeout(1200);
  await d.screenshot({ path: '/tmp/claude-0/s/799213872734/scratchpad/sample-inv.png' });
  const f = d.frameLocator('iframe[title="Inventory sample screen"]');
  T(/home-sample-inv/.test(d.url()) && /Next/.test(await d.locator('main, body').first().innerText()), 'Inventory sample opens, labelled Next');
  T(/Stock value/.test(await f.locator('body').innerText()), 'Inventory sample screen shows its dashboard');
  await f.locator('button', { hasText: /^Items$/ }).first().click(); await d.waitForTimeout(300);
  T(/EL-0007/.test(await f.locator('body').innerText()), 'Inventory sample tabs work');
  await f.locator('button', { hasText: '‹ Home' }).first().dispatchEvent('click'); await d.waitForTimeout(800);
  T(/#home$/.test(d.url()) || !/sample/.test(d.url()), '‹ Home in the sample goes back to Home', d.url());
  await d.locator('nav.apps button', { hasText: 'HR design (sample)' }).click(); await d.waitForTimeout(1200);
  T(/Staff in today/.test(await d.frameLocator('iframe[title="Staff and HR sample screen"]').locator('body').innerText()), 'HR design sample opens');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
