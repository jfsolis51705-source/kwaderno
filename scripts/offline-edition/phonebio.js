// Phone app (downloaded edition) check. Needs: the built app served at http://localhost:8796/app/ (build.py <dir>/app …; python3 -m http.server 8796 in <dir>)
// Owner's request 2026-12-16: "Use fingerprint to log in, option to password" (fake fingerprint sensor; the real one is KelsonBio in APK 42+).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + g)); if (!c) fails++; };
  const errs = []; const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const calls = [];
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); window.__fpOk = sessionStorage.getItem('fpno') ? false : true;
    window.KelsonBio = { available: () => true, check: (id) => { window.__fpAsked = (window.__fpAsked || 0) + 1; setTimeout(() => window.__kwBio(id, window.__fpOk), 50); } };
    if (!sessionStorage.getItem('started')) { sessionStorage.setItem('started', '1'); localStorage.setItem('kelson-hub-session', JSON.stringify({ access: 'x', refresh: 'r1', exp: Date.now() + 3600e3, email: 'owner@example.com', uid: 'u1', admin: false, stores: [] })); } });
  await ctx.route(/supabase\.co/, (r) => { const u = r.request().url(); calls.push(u.replace(/^.*supabase\.co/, ''));
    if (/auth\/v1\/token/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 'a2', refresh_token: 'r2', expires_in: 3600, user: { id: 'u1', email: 'owner@example.com' } }) });
    return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8796/app/index.html'); await p.waitForTimeout(5000);
  await p.click('#brandMenu'); await p.waitForSelector('#menuBioSet'); T(/Use .*fingerprint/.test(await p.locator('#menuBioSet').innerText()), 'menu offers "Use fingerprint to log in"');
  await p.click('#menuBioSet'); await p.waitForTimeout(500); T(await p.evaluate(() => window.__kwHub.status().bio.on && window.__fpAsked === 1), 'turning it on asks for the fingerprint first');
  await p.click('#brandMenu'); await p.click('#menuLogout'); T(/fingerprint/.test(await p.locator('#dlg').innerText()), 'Log out says: next time, use your fingerprint');
  await p.locator('#dlg').getByRole('button', { name: 'Log out' }).click(); await p.waitForTimeout(4000);
  T(!(await p.evaluate(() => localStorage.getItem('kelson-hub-session'))) && !calls.some((c) => /logout/.test(c)), 'Log out locks this phone (no sign-in left open, nothing revoked)');
  const bioBtn = p.locator('#afBio, #menuBio').first();
  if (!(await p.locator('#afBio').count())) { await p.click('#brandMenu'); await p.waitForSelector('#brandMenuBox'); }
  T(await bioBtn.isVisible() && /owner@example.com/.test(await bioBtn.innerText()), 'signed out: "Log in with fingerprint · email" is shown', await p.locator('body').innerText().then((t) => t.slice(0, 200)));
  await p.screenshot({ path: process.argv[2] + '/bio-login.png' });
  // a wrong finger / cancel keeps it locked
  await p.evaluate(() => { sessionStorage.setItem('fpno', '1'); window.__fpOk = false; }); await bioBtn.click(); await p.waitForTimeout(800);
  T(!(await p.evaluate(() => localStorage.getItem('kelson-hub-session'))), 'fingerprint not confirmed: stays logged out');
  await p.evaluate(() => { sessionStorage.removeItem('fpno'); window.__fpOk = true; });
  if (!(await p.locator('#afBio, #menuBio').first().isVisible().catch(() => false))) { await p.click('#brandMenu'); await p.waitForSelector('#menuBio'); }
  await p.locator('#afBio, #menuBio').first().click(); await p.waitForTimeout(4000);
  const sess = await p.evaluate(() => JSON.parse(localStorage.getItem('kelson-hub-session') || 'null'));
  T(sess && sess.access === 'a2' && sess.email === 'owner@example.com', 'fingerprint log-in: signed in again with a fresh sign-in', JSON.stringify(sess));
  // turning it off then logging out really signs out
  await p.click('#brandMenu'); await p.click('#menuLogout'); await p.locator('#dlg').getByRole('button', { name: 'Log out' }).click(); await p.waitForTimeout(3000);
  await p.evaluate(async () => { localStorage.setItem('kelson-hub-session', JSON.stringify({ access: 'x', refresh: 'r1', exp: Date.now() + 3600e3, email: 'owner@example.com', uid: 'u1' })); });
  await p.evaluate(() => window.__kwHub.signOut()); T(await p.evaluate(() => !window.__kwHub.status().bio.on), 'a full Sign out (Settings) also turns fingerprint log-in off');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? 'FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();
