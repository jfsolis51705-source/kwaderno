// "Need fingerprint / password / pattern to access it, same as lock and unlock of the phone" (owner, 2026-12-20): Which store? asks the
// phone's own lock before opening a store. Here: the browser path (iPhone Face ID / Touch ID / passcode, Android Chrome) with a fake
// platform authenticator (WebAuthn). Device mode, demo store loaded (owner PIN 2580, barber 3579).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { sessionStorage.setItem('kw-device-test', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-dockmin', '0');
    window.__uv = { ok: true, made: 0, asked: 0 };
    window.PublicKeyCredential = function () {}; window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = async () => true;
    const no = () => Object.assign(new Error('cancelled'), { name: 'NotAllowedError' });
    Object.defineProperty(navigator, 'credentials', { configurable: true, value: {
      create: async (o) => { window.__uv.made++; window.__uv.uv = o.publicKey.authenticatorSelection.userVerification; if (!window.__uv.ok) throw no(); return { rawId: new Uint8Array([1, 2, 3, 4]).buffer }; },
      get: async (o) => { window.__uv.asked++; window.__uv.uv = o.publicKey.userVerification; if (!window.__uv.ok) throw no(); return { id: 'x' }; } } }); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(15000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home-settings'); await d.waitForTimeout(5000);
  await d.locator('#demoLoad').click(); await d.waitForSelector('#demoGo');
  if (await d.locator('#demoOwnerPin').count()) { await d.fill('#demoOwnerPin', '2580'); await d.fill('#demoOwnerPin2', '2580'); }
  await d.click('#demoGo'); await d.waitForFunction(() => !document.getElementById('dlg').open, null, { timeout: 60000 }); await d.waitForTimeout(1500);
  await d.goto(U + '#home'); await d.waitForTimeout(1200);
  // every store asks: password / owner PIN, the QR ID card, or the phone's own lock (owner, 2026-12-23: "every store need password or Qrcode scanner")
  const pick = async () => { await d.click('#brandMenu'); await d.click('#menuStores'); await d.waitForSelector('#storePick'); };
  await pick(); await d.locator('#storePick [data-store="bdemo3"]').click(); await d.waitForSelector('#switchGate');
  T(await d.locator('#swPw').isVisible() && await d.locator('#swQr').isVisible() && await d.locator('#swPhone').isVisible(), 'the store asks: password / owner PIN, Scan the QR ID card, or the phone lock');
  await d.click('#swPhone'); await d.waitForTimeout(800);
  T(await d.evaluate(() => window.__uv.made === 1 && window.__uv.uv === 'required'), 'first time: the phone sets up its own check (Face ID / fingerprint / passcode, user verification required)');
  T(/Barber/.test(await d.locator('#storeName').innerText()) && !(await d.locator('#lockPin').count()), '…passed: the barber shop opens without its PIN');
  await d.evaluate(() => { window.__uv.ok = false; }); await pick(); await d.locator('#storePick [data-store="main"]').click(); await d.waitForSelector('#switchGate'); await d.click('#swPhone'); await d.waitForTimeout(700);
  T(await d.evaluate(() => window.__uv.asked === 1) && await d.locator('#switchGate').isVisible() && /Not confirmed/.test(await d.locator('#swMsg').innerText()), 'cancelled or wrong: the store stays closed');
  await d.evaluate(() => { window.__uv.ok = true; }); await d.click('#swPhone'); await d.waitForTimeout(900);
  T(await d.evaluate(() => window.__uv.asked === 2) && /Nena/.test(await d.locator('#storeName').innerText()), 'confirmed: the main store opens');
  // phone lock switched off: no phone check offered; the password or the QR ID card opens it
  await d.evaluate(() => { localStorage.setItem('kw-storelock', '0'); sessionStorage.clear(); sessionStorage.setItem('kw-device-test', '1'); }); await d.reload(); await d.waitForTimeout(3000);
  if (await d.locator('#lockPin').count()) { await d.fill('#lockPin', '2580'); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(600); }
  const n0 = await d.evaluate(() => window.__uv.asked + window.__uv.made); await pick(); await d.locator('#storePick [data-store="bdemo3"]').click(); await d.waitForSelector('#switchGate');
  T((await d.evaluate(() => window.__uv.asked + window.__uv.made)) === n0 && !(await d.locator('#swPhone').count()) && await d.locator('#swPw').isVisible(), 'switch off: no phone check, the password asks');
  await d.fill('#swPw', '2580'); await d.click('#swGo'); await d.waitForTimeout(900);
  T(/Barber/.test(await d.locator('#storeName').innerText()), 'the owner PIN opens the store');
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
