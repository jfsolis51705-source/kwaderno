// Phone app: sign-up with slides + steps (no OTP, no email check; details go to the Super Admin), the phone's lock to open a store,
// the recovery QR, forgot password with the QR, and the Super Admin's default password (owner, 2026-12-20).
// Needs the built app at http://localhost:8796/app/ (see phonemenu.js). Fake sign-in service; fake fingerprint (KelsonBio).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  const errs = [];
  const mk = async ({ bio, signed, me } = {}) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const calls = [];
    await ctx.addInitScript(([k, sg]) => { localStorage.setItem('kw-lang', 'en'); window.__fpOk = true;
      if (k) window.KelsonBio = { available: () => true, kind: () => k, check: (id) => { window.__fpAsked = (window.__fpAsked || 0) + 1; setTimeout(() => window.__kwBio(id, window.__fpOk), 50); } };
      if (sg && !sessionStorage.getItem('started')) { sessionStorage.setItem('started', '1'); localStorage.setItem('kw-welcome-seen', '1');
        localStorage.setItem('kelson-hub-session', JSON.stringify({ access: 'x', refresh: 'r1', exp: Date.now() + 3600e3, email: 'owner@example.com', uid: 'u1', admin: false, stores: [] })); } }, [bio || '', !!signed]);
    await ctx.route(/supabase\.co/, async (r) => { const u = r.request().url(), m = r.request().method(), body = r.request().postData() || ''; calls.push(m + ' ' + u.replace(/^.*supabase\.co/, '') + ' ' + body.slice(0, 400));
      const J = (o, st = 200) => r.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(o) });
      if (/functions\/v1\/kw-signup/.test(u)) return J({ ok: true });
      if (/functions\/v1\/kw-account/.test(u)) return /KELSON-RECOVER-[A-Z2-9]{32}/.test(body) ? J({ ok: true, email: 'owner@example.com' }) : J({ error: 'unknown' }, 404);
      if (/auth\/v1\/token/.test(u)) return J({ access_token: 'a2', refresh_token: 'r2', expires_in: 3600, user: { id: 'u1', email: 'owner@example.com' } });
      if (/auth\/v1\/user/.test(u)) return J({ id: 'u1' });
      if (/rpc\/kw_me/.test(u)) return J({ admin: false, stores: [], must_change: !!(me && me.must) });
      if (/rpc\/kw_recovery_set/.test(u)) return J('2026-12-20T10:00:00Z');
      return J([]); });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8796/app/index.html'); await p.waitForTimeout(4500); return { p, calls, ctx }; };

  // 1) new phone: slides → country → Create account → 4 steps; the details go with the sign-up, no OTP
  { const { p, calls, ctx } = await mk();
    T(await p.locator('#kwWelcome').isVisible(), 'slides first'); await p.click('#kwSkip'); await p.click('#cf-PH'); await p.waitForTimeout(400);
    await p.click('#afCreate'); await p.waitForSelector('#kwSignup');
    T((await p.locator('#kwSignup .kw-step').count()) === 4 && /no OTP/.test(await p.locator('#kwSignup').innerText()), 'sign-up: 4 steps on the tech background, "no OTP"');
    await p.click('#suNext'); T(/Enter your name/.test(await p.locator('#suMsg').innerText()), 'step 1 needs a name');
    await p.fill('#su2-name', 'Maria Santos'); await p.fill('#su2-mobile', '+63 917 000 0000'); await p.click('#suNext');
    await p.fill('#su2-store', 'Test Store'); await p.locator('#suKinds button', { hasText: 'Coffee' }).click(); await p.fill('#su2-area', 'Quezon City'); await p.click('#suNext');
    await p.fill('#su2-email', 'owner@example.com'); await p.fill('#su2-pw', 'Abcdefg12!'); await p.click('#suNext');
    T(/Privacy/.test(await p.locator('#suMsg').innerText()), 'step 3 needs the privacy agreement');
    await p.check('#su2-agree'); await p.click('#suNext'); await p.waitForTimeout(2500);
    const su = calls.find((c) => /kw-signup/.test(c)) || '';
    T(/"name":"Maria Santos"/.test(su) && /"mobile":"\+63 917/.test(su) && /"store":"Test Store"/.test(su) && /"biz":"coffee"/.test(su) && /"country":"PH"/.test(su) && /"area":"Quezon City"/.test(su), 'the sign-up carries the details for the Super Admin', su);
    T(!calls.some((c) => /verify|otp|auth\/v1\/signup/.test(c)), 'no OTP and no email check');
    T(await p.locator('#suLock').isVisible() && await p.locator('#suRec').isVisible() && /KELSON never sees/.test(await p.locator('#kwSignup').innerText()), 'step 4: phone lock + recovery QR, with the note that KELSON never sees the fingerprint');
    await ctx.close(); }

  // 2) signed in, Android with fingerprint/lock (the store-open lock itself is tested in harness suites/phonelock.js)
  { const { p, calls, ctx } = await mk({ bio: 'finger', signed: true });
    await p.evaluate(() => localStorage.setItem('kw-su-prefill', JSON.stringify({ store: 'Prefilled Store', biz: 'grocery' }))); await p.reload(); await p.waitForTimeout(3500);
    T((await p.inputValue('#su-name')) === 'Prefilled Store' && (await p.inputValue('#su-biz')) === 'grocery', 'store set-up is prefilled from the sign-up');
    await p.check('#su-consent'); await p.selectOption('#bdMonth', '03').catch(() => {}); await p.selectOption('#bdDay', '21').catch(() => {}); await p.click('button[type=submit]'); await p.waitForTimeout(2000);
    // 3) recovery QR: phone lock first, then a QR shown once; only the hash goes up
    if (await p.locator('#tourAfterGo').isVisible().catch(() => false)) { await p.click('#tourAfterGo'); await p.waitForTimeout(300); } // the App Tour opens once after set-up (owner, 2026-12-23)
    await p.evaluate(() => { location.hash = '#home-settings'; }); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__fpOk = true; window.__fpAsked = 0; }); await p.click('#hubRecQrMake'); await p.waitForSelector('#qrOnceBox');
    T((await p.evaluate(() => window.__fpAsked)) === 1, 'the recovery QR asks the phone lock first');
    const code = await p.locator('#qrOnceCode').innerText(), up = calls.find((c) => /kw_recovery_set/.test(c)) || '';
    T(await p.locator('#qrOnceShot').isVisible() && await p.locator('#qrOncePrint').count() === 0, 'phone app: no print page (it had no way back); it asks for a screenshot instead');
    T(/^KELSON-RECOVER-[A-Z2-9]{32}$/.test(code) && /"p_hash":"[0-9a-f]{64}"/.test(up) && !up.includes(code) && await p.locator('#qrOnceCard .kid-qr svg').count() === 1, 'recovery QR: shown once as a QR; only its SHA-256 goes to KELSON', up);
    T(/KELSON never sees/.test(await p.locator('#accountCard').innerText()) && await p.locator('#storeLockSw').isChecked(), 'Settings: the phone-lock switch and the note');
    await ctx.close();
    // 4) forgot password with the recovery QR (signed-out phone)
    const o = await mk(); await o.p.evaluate(() => { localStorage.setItem('kw-welcome-seen', '1'); }); await o.p.reload(); await o.p.waitForTimeout(3500);
    await o.p.click('#cf-PH'); await o.p.waitForTimeout(300); await o.p.click('#afSignIn'); await o.p.waitForSelector('#hubRecQr'); await o.p.click('#hubRecQr'); await o.p.waitForSelector('#recBox');
    await o.p.fill('#recCode', 'KELSON-RECOVER-WRONGWRONGWRONGWRONGWRONGWR'); await o.p.fill('#recNew1', 'brandnew99'); await o.p.fill('#recNew2', 'brandnew99'); await o.p.click('#recGo'); await o.p.waitForTimeout(800);
    T(/unknown or was already used/.test(await o.p.locator('#recMsg').innerText()), 'a wrong or used QR is refused');
    await o.p.fill('#recCode', code); await o.p.fill('#recNew1', 'brandnew99'); await o.p.fill('#recNew2', 'brandnew99'); await o.p.click('#recGo'); await o.p.waitForTimeout(2500);
    T(o.calls.some((c) => /kw-account .*"action":"recover".*brandnew99/.test(c)) && o.calls.some((c) => /auth\/v1\/token\?grant_type=password .*brandnew99/.test(c)), 'the QR sets the new password and the phone signs in with it', o.calls.join('\n'));
    await o.ctx.close(); }

  // 5) after a Super Admin default password: the app asks for a new one right away
  { const { p, ctx } = await mk({ signed: true, me: { must: true } });
    await p.evaluate(() => window.__kwHub.signIn('owner@example.com', 'Kelson-ABCD-2345')); await p.reload(); await p.waitForTimeout(4500);
    T(await p.locator('#pwNew1').isVisible() && /one-time password/.test(await p.locator('#dlg').innerText()), 'a default password → "choose your own password now"');
    await ctx.close(); }
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
