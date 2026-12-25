// 👥 HR icon (owner, 2026-12-25: "add to kelson app HR icon"): Home tile → Staff & HR (overview, staff HR details, leave, settings),
// reusing the Staff & attendance staff list; leave approval and Gov IDs need the owner PIN; editing a staff member keeps its HR data.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(2500);
  for (const biz of ['retail', 'coffee', 'svc-barber']) {
    await d.evaluate(async (bz) => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: bz }); }, biz);
    await d.goto(U + '#home'); await d.waitForTimeout(800);
    const t = await d.locator('nav.apps').innerText();
    T(!/(^|\n)HR(\n|$)/.test(t) && /Attendance|Staff & attendance/.test(t) && /HR design \(sample\)/.test(t), biz + ': HR icon off Home (owner 2026-12-25), Attendance and HR design kept', t.replace(/\n/g, ' | '));
  }
  await d.evaluate(async () => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: 'retail' }); });
  await d.goto(U + '#home'); await d.waitForTimeout(800);
  await d.goto(U + '#home-hr'); await d.waitForTimeout(800);
  T(await d.locator('h1', { hasText: 'Staff & HR' }).count() === 1, 'Staff & HR screen still opens');
  // add a staff member through the existing form
  await d.locator('#hrView button', { hasText: '+ Staff' }).first().click(); await d.fill('#stName', 'Test Staff'); await d.fill('#stPin', '4826');
  await d.locator('#dlg button', { hasText: 'Save' }).click(); await d.waitForTimeout(800);
  T(/1/.test(await d.locator('#hrIn').innerText()), 'overview shows staff in today count', await d.locator('#hrIn').innerText());
  await d.locator('#hrTabs button', { hasText: 'Staff' }).first().click(); await d.waitForTimeout(300);
  await d.locator('#hrView button', { hasText: 'HR details' }).click(); await d.fill('#hrPos', 'Cashier'); await d.fill('#hrDept', 'Store');
  await d.locator('#dlg button', { hasText: 'Save' }).click(); await d.waitForTimeout(700);
  T(/Cashier · Store/.test(await d.locator('#hrView').innerText()), 'HR details saved on the staff list');
  await d.locator('#hrView button', { hasText: /^Edit$/ }).click(); await d.locator('#dlg button', { hasText: 'Save' }).click(); await d.waitForTimeout(700);
  T(/Cashier · Store/.test(await d.locator('#hrView').innerText()), 'editing the staff member keeps the HR details');
  await d.locator('#hrTabs button', { hasText: 'Leave' }).click(); await d.waitForTimeout(300);
  await d.click('#lvFile'); await d.click('#lvSubmit'); await d.waitForTimeout(700);
  T(/Waiting for approval/.test(await d.locator('#hrView').innerText()), 'filed leave waits for approval');
  await d.locator('#hrView button', { hasText: 'Approve' }).first().click(); await d.waitForTimeout(500);
  T(await d.locator('#dlg[open]').count() === 1 && /owner PIN/i.test(await d.locator('#dlg').innerText()), 'approving asks for the owner PIN');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
