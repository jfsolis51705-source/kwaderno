// Phone app (downloaded edition) check. Needs: the built app served at http://localhost:8796/app/ (build.py <dir>/app …; python3 -m http.server 8796 in <dir>)
// Owner's request 2026-12-16: "We need log out in the menu, maybe tap KELSON".
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + g)); if (!c) fails++; };
  const errs = []; const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); if (!sessionStorage.getItem('done')) localStorage.setItem('kelson-hub-session', JSON.stringify({ access: 'x', refresh: 'y', exp: Date.now() + 3600e3, email: 'owner@example.com', uid: 'u1', admin: false, stores: [] })); });
  await ctx.route(/supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8796/app/index.html'); await p.waitForTimeout(5000);
  await p.click('#brandMenu'); await p.waitForSelector('#brandMenuBox');
  const txt = await p.locator('#brandMenuBox').innerText();
  T(/owner@example.com/.test(txt) && /KELSON ID: K-/.test(txt) && /Settings/.test(txt), 'tap KELSON: menu shows the account, KELSON ID, Settings', txt);
  T(await p.locator('#menuLogout').isVisible(), 'menu has Log out');
  await p.screenshot({ path: process.argv[2] + '/brandmenu.png' });
  await p.evaluate(() => sessionStorage.setItem('done', '1'));
  await p.click('#menuLogout'); await p.locator('#dlg').getByRole('button', { name: 'Log out' }).click(); await p.waitForTimeout(4000);
  T(!(await p.evaluate(() => localStorage.getItem('kelson-hub-session'))), 'Log out signs the phone out');
  await p.click('#brandMenu'); await p.waitForSelector('#brandMenuBox');
  T(await p.locator('#menuSignin').isVisible() && !(await p.locator('#menuLogout').count()), 'signed out: the menu offers Sign in');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? 'FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();
