// 🔑 PIN recovery QR (owner, 2026-12-22: "put it all in MVP, real app APK, demo app APK"): Store settings → QR codes → make it (after the
// owner PIN), shown once; Forgot PIN? → Use my PIN recovery QR unlocks with no internet, works once; Log out's Sign in has Forgot PIN?.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(15000);
  await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForTimeout(3500);
  T(await d.locator('#qrPinBtn').isVisible(), 'Store settings → QR codes has "Make my PIN recovery QR"');
  // set an owner PIN
  await d.evaluate(() => window.__kwTest?.noop); await d.evaluate(async () => {});
  await d.locator('#qrPinBtn').click(); await d.waitForTimeout(800);
  // no PIN yet → shown at once (no phone lock in this browser)
  await d.waitForSelector('#qrOnceCode'); const code1 = (await d.locator('#qrOnceCode').innerText()).trim();
  T(/^KELSON-PIN-[A-Z2-9]{24}$/.test(code1) && (await d.locator('#qrOnceCard .kid-qr svg').count()) === 1, 'the QR and its code are shown once', code1);
  // the card: a real QR size (not an empty box), Owner card look, Save and Print go to the phone app's bridge when it has one
  const qb = await d.locator('#qrOnceCard .kid-qr svg').boundingBox();
  T(qb && qb.width > 80 && qb.height > 80 && /OWNER KEY/.test(await d.locator('#qrOnceCard').innerText()), 'owner QR is drawn on the tech ID card at a real size', JSON.stringify(qb));
  await d.evaluate(() => { window.__fileCalls = []; window.KelsonFile = { save: () => 'Downloads', saveBase64: (n, m, b) => { window.__fileCalls.push(['save', n, m, b.length, b.startsWith('/9j/')]); window.__jpg = b; return 'Pictures/KELSON'; }, print: (ti, t, c) => { window.__fileCalls.push(['print', ti, c, /kid-qr/.test(t)]); return true; } }; });
  await d.locator('#qrOnceSave').click(); await d.locator('#qrOncePrint').click(); await d.waitForTimeout(300);
  const fc = await d.evaluate(() => window.__fileCalls);
  T(fc.length === 2 && fc[0][0] === 'save' && /^KELSON-.*\.jpg$/.test(fc[0][1]) && fc[0][2] === 'image/jpeg' && fc[0][3] > 20000 && fc[0][4] === true && fc[1][0] === 'print' && fc[1][2] === true && fc[1][3] === true, 'Save → a JPEG photo of the card in the Gallery, Print → the phone\'s print screen at ID size', JSON.stringify(fc));
  await d.evaluate(() => { delete window.KelsonFile; });
  const kept = await d.evaluate(() => JSON.stringify(window.__kwState?.branchDoc || {}));
  await d.keyboard.press('Escape'); await d.waitForTimeout(500);
  // set owner PIN 4826 through the PIN form
  await d.evaluate(() => { location.hash = '#home-settings'; }); await d.waitForTimeout(800);
  const setPin = await d.evaluate(() => typeof window.__kwPinForm); 
  await d.evaluate(() => document.querySelector('#qrPinBtn')?.scrollIntoView());
  // making a new QR now asks for the owner PIN once a PIN exists: set the PIN via Branch → Security
  await d.goto('http://localhost:8765/phone-test.html#home-branches'); await d.waitForTimeout(2500);
  const pinBtn = d.locator('button', { hasText: /^Set$/ }).first();
  if (await pinBtn.count()) { await pinBtn.click(); await d.waitForTimeout(600); }
  if (await d.locator('#newPin').count()) { await d.fill('#newPin', '4826'); await d.fill('#newPin2', '4826'); await d.locator('#dlg button', { hasText: /Save|I-save/ }).first().click(); await d.waitForTimeout(1200); }
  const hasPin = await d.evaluate(async () => { const db = await window.claude.use('db'); const s = await db.doc('store/branches').get(); const x = s.exists ? s.data() : {}; return { pin: !!x.ownerLock, rec: !!x.pinRec }; }).catch(() => ({}));
  T(hasPin.pin && hasPin.rec, 'owner PIN set, and only the QR\'s hash is kept in the store data', JSON.stringify(hasPin));
  const noCode = await d.evaluate(async (c) => { const db = await window.claude.use('db'); const s = await db.doc('store/branches').get(); return !JSON.stringify(s.data()).includes(c); }, code1);
  T(noCode, 'the code itself is never saved');
  // forgot PIN → use the QR (a wrong one first)
  // logged out: Sign in → Forgot PIN? (the owner PIN is forgotten)
  await d.evaluate(() => { location.hash = '#home'; }); await d.waitForTimeout(800); if (await d.locator('#dlg[open]').count()) await d.keyboard.press('Escape');
  await d.click('#brandMenu'); await d.click('#menuLogout'); await d.waitForTimeout(300); await d.locator('#dlg button', { hasText: /Log out/ }).last().click(); await d.waitForTimeout(1200);
  if (await d.locator('#cf-PH').count()) { await d.locator('#cf-PH').click(); await d.waitForTimeout(300); }
  await d.locator('#afSignIn').click();
  await d.waitForSelector('#outForgot'); await d.click('#outForgot'); await d.waitForTimeout(600);
  T(await d.locator('#forgotPinQr').count() === 1, 'Forgot PIN? offers "Use my PIN recovery QR (no internet)"');
  await d.click('#forgotPinQr'); await d.waitForSelector('#pinRecCode');
  await d.fill('#pinRecCode', 'KELSON-PIN-AAAAAAAAAAAAAAAAAAAAAAAA'); await d.click('#pinRecGo'); await d.waitForTimeout(500);
  T(/unknown/.test(await d.locator('#pinRecMsg').innerText()), 'a wrong QR is refused');
  await d.fill('#pinRecCode', code1.toLowerCase()); await d.click('#pinRecGo'); await d.waitForTimeout(1500);
  const after = await d.evaluate(async () => { const db = await window.claude.use('db'); const s = await db.doc('store/branches').get(); const x = s.data(); return { pin: !!x.ownerLock, rec: !!x.pinRec }; });
  T(!after.pin && !after.rec, 'the right QR unlocks: owner PIN cleared, the QR used up', JSON.stringify(after));
  T(await d.locator('#newPin').count() === 1, 'it asks for a new owner PIN right away');
  // owner QR opens a locked branch's PIN screen (scan button there), like the owner PIN
  await d.fill('#newPin', '4826'); await d.fill('#newPin2', '4826'); await d.locator('#dlg button', { hasText: /Save|I-save/ }).first().click(); await d.waitForTimeout(1000);
  await d.evaluate(() => { location.hash = '#home-settings'; }); await d.waitForTimeout(1500); await d.click('#qrPinBtn'); await d.waitForTimeout(500);
  await d.fill('#lockPin', '4826'); await d.locator('#dlg button', { hasText: 'Unlock' }).first().click(); await d.waitForSelector('#qrOnceCode'); await d.keyboard.press('Escape');
  await d.evaluate(() => { sessionStorage.clear(); location.hash = '#home-branches'; }); await d.waitForTimeout(1500);
  await d.locator('button', { hasText: 'Enter owner PIN' }).first().click(); await d.waitForTimeout(600);
  T(await d.locator('#pinPadQr').count() === 1, 'every PIN screen has "Scan the owner QR" once the owner QR exists (opens any store or branch)');
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
