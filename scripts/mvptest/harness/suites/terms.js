// 📜 Terms & Conditions in Settings (owner, 2026-12-28: "terms and condition is permanent once checked"; "all terms and condition only inside the settings,
// its hidden need to click first to see the full terms") + product names and codes from the phone's own products for "Help KELSON learn"
// (owner: "its part of helping kelson agreement we get it from the phone data and record to super admin").
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { sessionStorage.setItem('kw-device-test', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-dockmin', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home-settings'); await d.waitForTimeout(5000);
  await d.locator('#termsCard').scrollIntoViewIfNeeded();
  T(await d.locator('#termsCard').count() === 1 && !(await d.locator('#termsText').isVisible()), 'Settings has the Terms & Conditions card, the terms hidden');
  await d.click('#termsShow'); await d.waitForTimeout(200);
  const txt = await d.locator('#termsText').innerText();
  T(await d.locator('#termsText').isVisible() && /Help KELSON learn/.test(txt) && /barcodes or QR codes/.test(txt) && !/BIR|Super Admin|sell/i.test(txt), '"Show Terms" opens the full terms (no revenue office, no admin, no selling)', txt.slice(0, 200));
  await d.click('#termsConfirm'); await d.waitForTimeout(300);
  T(!(await d.locator('#termsDone').count()), 'Confirm without the tick does nothing');
  await d.check('#termsAgree'); await d.click('#termsConfirm'); await d.waitForTimeout(800);
  await d.locator('#termsCard').scrollIntoViewIfNeeded();
  T(await d.locator('#termsDone').count() === 1 && await d.isDisabled('#termsAgree') && await d.isChecked('#termsAgree') && !(await d.locator('#termsConfirm').count()), 'Confirmed: ticked for good (box locked, no Confirm), with the date');
  await d.goto(U + '#home'); await d.reload(); await d.waitForTimeout(4000); await d.goto(U + '#home-settings'); await d.waitForTimeout(1500);
  T(await d.locator('#termsDone').count() === 1 && await d.isDisabled('#termsAgree'), 'still agreed after a reload (permanent)');
  T(await d.locator('#shareLearn').count() === 1, '"Help KELSON learn" stays in Privacy & my data (can be turned off: data privacy law)');
  // product codes from the phone's products
  await d.locator('#demoLoad').scrollIntoViewIfNeeded(); await d.locator('#demoLoad').click(); await d.waitForSelector('#demoGo');
  if (await d.locator('#demoOwnerPin').count()) { await d.fill('#demoOwnerPin', '2580'); await d.fill('#demoOwnerPin2', '2580'); }
  await d.click('#demoGo'); await d.waitForFunction(() => !document.querySelector('#dlg #demoGo') || !document.getElementById('dlg').open, null, { timeout: 90000 }); await d.waitForTimeout(4000);
  const la = await d.evaluate(() => window.__kwLearnedAdd());
  T(la.add.length >= 10 && la.add.every((x) => x[0] && x[1] && /^(gs1|barcode|qr)$/.test(x[3])), `the store's products go up as [name, barcode, size, kind] (${la.add.length})`, JSON.stringify(la.add.slice(0, 3)));
  T(JSON.stringify(la.kind) === JSON.stringify(['gs1', 'bad', 'qr', 'no', 'no']), 'code kinds: GS1, wrong check digit, QR text, payment QR and phone numbers refused', JSON.stringify(la.kind));
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); process.exit(fails ? 1 : 0); })();
