const { chromium } = require('playwright');
(async () => { const S = process.argv[2]; const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'desktop'); });
  // new merchant: consent required at sign-up
  const m = await ctx.newPage(); m.on('pageerror', (e) => errors.push('m: ' + e.message)); m.setDefaultTimeout(15000);
  await m.goto('http://localhost:8765/merchant-test.html#home'); await m.waitForSelector('text=Set up your store');
  await m.fill('#su-name', 'Aling Rosa Store'); await m.click('text=Start using KWADERNO'); await m.waitForTimeout(500);
  check('sign-up blocked without consent', await m.locator('#su-name').count() === 1);
  await m.click('#privacyNotice >> xpath=..', { trial: true }).catch(() => {});
  await m.locator('a', { hasText: 'Privacy Notice' }).click(); await m.waitForSelector('#privacyNotice'); const pn = await m.locator('#privacyNotice').innerText();
  check('Privacy Notice covers RA 10173, what stays on phone, AI photos, rights, NPC', /RA 10173/.test(pn) && /stay on your device/.test(pn) && /teach KWADERNO's AI/.test(pn) && /National Privacy Commission/.test(pn), pn.slice(0, 200));
  await m.keyboard.press('Escape'); await m.check('#su-consent'); await m.selectOption('#bdMonth', '03').catch(() => {}); await m.selectOption('#bdDay', '21').catch(() => {}); await m.check('#su-ai'); await m.click('text=Start using KWADERNO'); await m.waitForTimeout(800);
  const prof = await m.evaluate(() => [...window.__store.entries()].find(([k]) => /store\/profile$/.test(k))?.[1]);
  check('consent + AI opt-in saved with version and date', prof?.privacy?.version === '2026-11-28' && prof.aiPhotos === true, JSON.stringify(prof));
  check('no consent banner after agreeing', (await m.locator('#consentBanner').count()) === 0);
  // existing store without consent: banner, then agree
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push('d: ' + e.message)); d.setDefaultTimeout(15000);
  await d.goto('http://localhost:8765/lock-test.html#home'); await d.waitForTimeout(1200);
  check('existing store sees the review banner', await d.locator('#consentBanner').count() === 1);
  await d.click('#consentAgree'); await d.waitForTimeout(500); check('agree → banner gone', await d.locator('#consentBanner').count() === 0);
  await d.goto('http://localhost:8765/lock-test.html#home-settings'); await d.waitForSelector('#privacyCard'); const pc = await d.locator('#privacyCard').innerText();
  check('Settings: "Privacy & my data" shows consent date + AI switch', /You agreed to the Privacy Notice/.test(pc) && await d.locator('#aiPhotosToggle').count() === 1, pc);
  await d.screenshot({ path: S + '/privacy-settings.png', fullPage: false });
  // Super Admin compliance card
  await d.goto('http://localhost:8765/lock-test.html#admin'); await d.waitForSelector('#complianceCard'); const cc = await d.locator('#complianceCard').innerText();
  check('Super Admin: compliance card (consent, AI opt-in, deletion requests)', /Consent on the current notice/.test(cc) && /Shelf photos allowed for AI/.test(cc) && /Deletion requests/.test(cc), cc);
  await d.locator('#complianceCard').screenshot({ path: S + '/compliance-card.png' });
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();
