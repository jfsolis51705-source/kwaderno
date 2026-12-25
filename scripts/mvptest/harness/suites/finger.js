// 👆 Staff fingerprint (owner, 2026-12-25: "biometric registration using phone technology"; "access … using biometric … with checked allowable
// Access"; "lock the hr icon"): a virtual phone authenticator. Register in HR → Staff (consent tick first), clock in and take a coffee break on
// the kitchen-style Attendance screen with the fingerprint, and open the locked HR with the fingerprint of a person given HR access.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 200)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); window.__kwCloudStoreForTests = true; });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.setDefaultTimeout(10000);
  const cdp = await ctx.newCDPSession(p); await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  p.on('filechooser', (fc) => fc.setFiles('fake-receipt.png').catch(() => {}));
  const recs = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => k.includes('attendance/')).map(([, v]) => v));
  await p.goto('http://localhost:8765/lock-test.html#home-hr'); await p.waitForTimeout(2500);
  await p.click('#hrUnlock'); await p.waitForTimeout(300);
  if (await p.locator('#hrSetPin').count()) { await p.click('#hrSetPin'); await p.waitForTimeout(400); await p.fill('#newPin', '2580'); await p.fill('#newPin2', '2580'); await p.locator('#dlg button', { hasText: /Save|I-save/ }).first().click(); await p.waitForTimeout(600); await p.click('#hrUnlock'); await p.waitForTimeout(300); }
  await p.fill('#lockPin', '2580'); await p.press('#lockPin', 'Enter'); await p.waitForTimeout(600);
  await p.click('text=Add the first staff member'); await p.fill('#stName', 'Rico'); await p.fill('#stPin', '1234'); await p.click('#dlg button.primary'); await p.waitForTimeout(600);
  await p.locator('#hrTabs button', { hasText: 'Staff' }).first().click(); await p.waitForTimeout(300);
  await p.click('[data-reg]'); await p.waitForSelector('#bioAgree');
  // Add the finger to the phone first: the box is there, and without Android's enrol screen (a browser) the steps show
  check('register shows "Add the finger to this phone first"', await p.locator('#fingerAddBox #fingerAdd').count() === 1 && !(await p.isVisible('#fingerSteps')));
  await p.click('#fingerAdd'); await p.waitForTimeout(150);
  check('without the phone app it shows the steps to add a finger', await p.isVisible('#fingerSteps') && /Add fingerprint/.test(await p.textContent('#fingerSteps')));
  await p.click('#bioRegGo'); await p.waitForTimeout(200);
  check('registration needs the person to agree first', await p.locator('#bioAgree').count() === 1 && /Tick the box/.test(await p.textContent('#toast')));
  await p.check('#bioAgree'); await p.click('#bioRegGo'); await p.waitForTimeout(9000);
  const st = await p.evaluate(() => [...window.__store.entries()].filter(([k]) => /^staff\//.test(k)).map(([, v]) => v)[0]);
  check('fingerprint registered (only the key id is kept)', !!st?.finger?.id && !st.face, JSON.stringify(st && Object.keys(st)));
  check('staff list shows Registered', /Registered/.test(await p.textContent('[data-reg]')), await p.textContent('[data-reg]'));
  await p.click('[data-acc]'); await p.waitForSelector('#acc-hr');
  check('Access shows fingerprint and face with their own Register buttons', /Fingerprint: ✅ Registered/.test(await p.textContent('#regBox')) && /Face: Not yet/.test(await p.textContent('#regBox')) && await p.locator('#regFinger').count() === 1 && await p.locator('#regFace').count() === 1, await p.textContent('#regBox'));
  await p.check('#acc-hr'); await p.click('#regFinger'); await p.waitForSelector('#bioAgree'); await p.check('#bioAgree'); await p.click('#bioRegGo'); await p.waitForSelector('#acc-hr', { timeout: 15000 }); await p.waitForTimeout(300);
  check('fingerprint registered again from Access, the unsaved tick kept', await p.isChecked('#acc-hr') && /Fingerprint: ✅/.test(await p.textContent('#regBox')));
  await p.check('#acc-screens'); await p.click('#accSave'); await p.waitForTimeout(500);
  check('access ticks saved', await p.evaluate(() => JSON.stringify([...window.__store.entries()].filter(([k]) => /^staff\//.test(k)).map(([, v]) => v)[0].access)) === '{"hr":true,"screens":true}');
  await p.goto('http://localhost:8765/lock-test.html#home-attendance'); await p.waitForTimeout(1500);
  await p.click('[data-staff] [data-act="in"]'); await p.waitForTimeout(2500);
  check('clocked in by fingerprint, selfie kept on the phone', (await recs()).some((r) => r.type === 'in' && r.method === 'fingerprint' && (!r.photo || (r.photo.device && r.photo.url.startsWith('data:')))), JSON.stringify((await recs()).map((r) => [r.type, r.method])));
  await p.click('[data-staff] [data-act="cb"]'); await p.waitForTimeout(1500);
  check('coffee break by fingerprint, no selfie', (await recs()).some((r) => r.type === 'cb' && r.method === 'fingerprint' && !r.photo));
  check('Rico shows in the On break column with a timer', /On break \(1\)/.test(await p.textContent('#attView')) && /left/.test(await p.textContent('.att-timer')), await p.textContent('#attView'));
  await p.reload(); await p.waitForTimeout(2000); await p.goto('http://localhost:8765/lock-test.html#home-hr'); await p.waitForTimeout(900);
  check('HR locked again after a reload', await p.locator('#hrLocked').count() === 1);
  await p.click('#hrUnlock'); await p.waitForSelector('#accBtn'); await p.click('#accBtn'); await p.waitForTimeout(1500);
  check('staff with HR access open HR with their fingerprint', await p.locator('#hrLocked').count() === 0 && await p.locator('h1', { hasText: 'Staff & HR' }).count() === 1);
  check('no page errors', !errors.length, errors.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); })();
