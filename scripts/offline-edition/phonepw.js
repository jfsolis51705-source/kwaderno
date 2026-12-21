// Phone app check. Needs the built app served at http://localhost:8796/app/ (see phoneprotect.js).
// Owner's requests 2026-12-16: "Forgot password use fingerprint", "Phone don't have fingerprint (email verification?)",
// "Fingerprint is the best option to change password". Fake fingerprint sensor (KelsonBio); fake sign-in service.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const errs = [];
  const mk = async (kind) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const calls = [];
    await ctx.addInitScript((k) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); window.__fpOk = !sessionStorage.getItem('fpno');
      if (k) window.KelsonBio = { available: () => true, kind: () => k, check: (id) => { window.__fpAsked = (window.__fpAsked || 0) + 1; setTimeout(() => window.__kwBio(id, window.__fpOk), 50); } };
      if (!sessionStorage.getItem('started')) { sessionStorage.setItem('started', '1'); localStorage.setItem('kelson-hub-session', JSON.stringify({ access: 'x', refresh: 'r1', exp: Date.now() + 3600e3, email: 'owner@example.com', uid: 'u1', admin: false, stores: [] })); } }, kind);
    await ctx.route(/supabase\.co/, async (r) => { const u = r.request().url(), m = r.request().method(); calls.push(m + ' ' + u.replace(/^.*supabase\.co/, '') + ' ' + (r.request().postData() || '').slice(0, 200));
      if (/auth\/v1\/(token|verify)/.test(u)) { if (/verify/.test(u) && !/"token":"123456"/.test(r.request().postData() || '')) return r.fulfill({ status: 403, contentType: 'application/json', body: '{"error_code":"otp_expired","msg":"Token has expired or is invalid"}' });
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 'a2', refresh_token: 'r2', expires_in: 3600, user: { id: 'u1', email: 'owner@example.com' } }) }); }
      if (/auth\/v1\/user/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"id":"u1"}' });
      if (/auth\/v1\/recover/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      if (/rpc\/kw_me/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"admin":false,"stores":[]}' });
      return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8796/app/index.html'); await p.waitForTimeout(4500); return { p, calls, ctx }; };
  // 1) change password from the menu: fingerprint first
  { const { p, calls, ctx } = await mk('finger');
    await p.evaluate(() => { window.__fpOk = false; }); await p.click('#brandMenu'); await p.click('#menuPw'); await p.waitForTimeout(600);
    T(!(await p.locator('#pwNew1').count()) && (await p.evaluate(() => window.__fpAsked)) === 1, 'Change password: a wrong finger stops it (no password form)');
    await p.evaluate(() => { window.__fpOk = true; }); await p.click('#brandMenu'); await p.click('#menuPw'); await p.waitForSelector('#pwNew1');
    T(/Confirmed/.test(await p.locator('#dlg').innerText()), 'Change password: fingerprint confirmed, then the new password form');
    await p.fill('#pwNew1', 'newpass123'); await p.fill('#pwNew2', 'newpass123'); await p.click('#pwSave'); await p.waitForTimeout(2500);
    T(calls.some((c) => /^PUT \/auth\/v1\/user .*newpass123/.test(c)), 'the new password goes to the sign-in service', calls.join('\n'));
    T(calls.some((c) => /^POST \/rest\/v1\/kw_backup/.test(c)) || (await p.evaluate(() => localStorage.getItem('kelson-hub-backup-sum'))) === null, 'the backup is redone with the new password (this test phone has no store yet)');
    // 2) forgot password with the fingerprint (after a fingerprint log-out)
    await p.waitForTimeout(1500); await p.click('#brandMenu'); await p.click('#menuBioSet'); await p.waitForTimeout(500);
    await p.click('#brandMenu'); await p.click('#menuLogout'); await p.locator('#dlg').getByRole('button', { name: 'Log out' }).click(); await p.waitForTimeout(3500);
    await p.evaluate(() => document.getElementById('afSignIn') ? document.getElementById('afSignIn').click() : null); if (!(await p.locator('#hubForgot').count())) { await p.click('#brandMenu'); await p.click('#menuSignin'); }
    await p.waitForSelector('#hubForgot'); await p.click('#hubForgot'); await p.waitForSelector('#hubForgotBioGo');
    T(!calls.some((c) => /recover/.test(c)), 'Forgot password: with fingerprint on, no email is sent');
    await p.click('#hubForgotBioGo'); await p.waitForSelector('#pwNew1'); const n = calls.length;
    await p.fill('#pwNew1', 'another123'); await p.fill('#pwNew2', 'another123'); await p.click('#pwSave'); await p.waitForTimeout(2500);
    T(calls.slice(n).some((c) => /^PUT \/auth\/v1\/user .*another123/.test(c)), 'Forgot password → fingerprint → new password saved');
    await ctx.close(); }
  // 3) a phone with no fingerprint: the screen lock is offered by name
  { const { p, ctx } = await mk('lock'); await p.click('#brandMenu'); const t = await p.locator('#brandMenuBox').innerText();
    T(/phone screen lock/.test(t) && !/fingerprint/i.test(t), 'no fingerprint: offers the phone screen lock instead', t); await ctx.close(); }
  // 4) no fingerprint, no screen lock: the email code
  { const { p, calls, ctx } = await mk(''); await p.evaluate(() => sessionStorage.setItem('started', '1')); await p.evaluate(() => window.__kwHub.signOut()); await p.reload(); await p.waitForTimeout(3500);
    await p.evaluate(() => document.getElementById('afSignIn')?.click()); if (!(await p.locator('#hubForgot').count())) { await p.click('#brandMenu'); await p.click('#menuSignin'); }
    await p.fill('#hubEmail', 'owner@example.com'); await p.click('#hubForgot'); await p.waitForSelector('#hubCode');
    T(calls.some((c) => /recover\?redirect_to=/.test(c)), 'Forgot password: the reset email is sent (code + link)');
    await p.fill('#hubCode', '999999'); await p.fill('#hubNew1', 'codepass123'); await p.fill('#hubNew2', 'codepass123'); await p.click('#hubCodeGo'); await p.waitForFunction(() => !/One moment/.test(document.getElementById('hubMsg')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
    T(/Wrong or old code/.test(await p.locator('#hubMsg').innerText()), 'a wrong code is refused');
    await p.fill('#hubCode', '123456'); await p.click('#hubCodeGo'); await p.waitForTimeout(3000);
    T(calls.some((c) => /^PUT \/auth\/v1\/user .*codepass123/.test(c)) && await p.evaluate(() => !!JSON.parse(localStorage.getItem('kelson-hub-session') || 'null')), 'the right code: new password saved and logged in');
    await ctx.close(); }
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? 'FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();
