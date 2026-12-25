// 🙂 Staff face check, no fingerprint (owner, 2026-12-25: "remove finger print permanent in the attendances and employee access"; "just focus on
// face recognition"; "if not working use password all will set up on hr settings"; "that will work on lock if authorize"). The real model
// (face-api / TensorFlow.js, 128 numbers a face) is measured separately on a public face set; here window.__kwFaceTest hands made-up face
// numbers per photo so the flow runs without the download: register (consent first), clock in by face, a stranger refused then the
// password, HR opened by the face of a person given HR access, the POS opened by a person given Unlock-screens access.
const { chromium } = require('playwright');
const fs = require('fs');
(async () => { const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 200)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-layout', 'phone'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); window.__kwCloudStoreForTests = true;
    // face numbers by file name: rico*.png = Rico's face (a little noise per photo), ana.png = someone else, blank.png = no face
    const base = (seed) => Array.from({ length: 128 }, (_, i) => Math.sin(i * (seed === 7 ? 3.1 : 12.9898) + seed) * 0.09);
    window.__kwFaceTest = async (f) => { const n = f.name || ''; console.log('FACE ' + n); if (/blank/.test(n)) return { why: 'noface' };
      const v = base(/ana/.test(n) ? 7 : 1); const k = (n.match(/\d/) || ['0'])[0] * 1; return { d: v.map((x, i) => x + Math.cos(i + k) * 0.004) }; };
    // the blink check's live frames: window.__live = 'rico' (blinks), 'ana' (someone else blinks), 'photo' (never blinks), 'swap' (Rico, then Ana after the blink)
    window.__live = 'rico'; window.__kwBlinkMs = 1500;
    window.__kwLiveTest = async (i, needD) => { const w = window.__live, who = w === 'swap' ? (i > 6 ? 'ana' : 'rico') : ['photo', 'peye', 'pstill'].includes(w) ? 'rico' : w;
      const open = w !== 'photo' && i >= 5 && i <= 7 ? 0.11 : 0.3 + (i % 3) * 0.005; await new Promise((r) => setTimeout(r, 20));
      // 'peye': the eye reader's view (how sure the eyes are closed); 'pstill': a still photo, half-shut eyes that never clearly open or close
      const pe = w === 'peye' ? (i >= 5 && i <= 7 ? 0.93 : 0.04) : w === 'pstill' ? 0.45 + (i % 3) * 0.05 : undefined;
      return { open, ...(pe !== undefined ? { p: pe } : {}), ...(needD ? { d: (await window.__kwFaceTest({ name: who + (i % 7) + '.png' })).d } : {}) }; }; });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (/^FACE/.test(m.text())) console.log(m.text()); }); p.setDefaultTimeout(10000);
  const png = fs.readFileSync('fake-receipt.png'), file = (name) => ({ name, mimeType: 'image/png', buffer: png });
  let next = ['rico1.png', 'rico2.png', 'rico3.png'];
  p.on('filechooser', (fc) => fc.setFiles(file(next.length ? next.shift() : 'rico4.png')).catch(() => {}));
  const recs = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => k.includes('attendance/')).map(([, v]) => v));
  const staff = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => /^staff\//.test(k)).map(([, v]) => v)[0]);
  await p.goto('http://localhost:8765/lock-test.html#home-hr'); await p.waitForTimeout(2500);
  await p.click('#hrUnlock'); await p.waitForTimeout(300);
  if (await p.locator('#hrSetPin').count()) { await p.click('#hrSetPin'); await p.waitForTimeout(400); await p.fill('#newPin', '2580'); await p.fill('#newPin2', '2580'); await p.locator('#dlg button', { hasText: /Save|I-save/ }).first().click(); await p.waitForTimeout(600); await p.click('#hrUnlock'); await p.waitForTimeout(300); }
  await p.fill('#lockPin', '2580'); await p.press('#lockPin', 'Enter'); await p.waitForTimeout(600);
  await p.locator('#hrTabs button', { hasText: 'Settings' }).click(); await p.waitForTimeout(300);
  check('HR settings: face only, no fingerprint choice, blink check on, password backup there', await p.locator('#hrVerify').count() === 0 && await p.isChecked('#hrBlink') && /face \(TensorFlow\.js/.test(await p.textContent('#hrView')) && /Staff password \(PIN\)/.test(await p.textContent('#hrView')) && !/[Ff]ingerprint/.test(await p.textContent('#hrView')));
  await p.locator('#hrTabs button', { hasText: 'Overview' }).click(); await p.waitForTimeout(200);
  await p.click('text=Add the first staff member'); await p.fill('#stName', 'Rico'); await p.fill('#stPin', '1234'); await p.click('#dlg button.primary'); await p.waitForTimeout(600);
  await p.locator('#hrTabs button', { hasText: 'Staff' }).first().click(); await p.waitForTimeout(300);
  await p.click('[data-reg]'); await p.waitForSelector('#bioAgree');
  check('register: face only, no fingerprint', /Face: 3 selfies/.test(await p.textContent('#bioReg')) && !/[Ff]ingerprint/.test(await p.textContent('#bioReg')) && await p.locator('#fingerAddBox').count() === 0);
  await p.click('#bioRegGo'); await p.waitForTimeout(200);
  check('registration needs the person to agree first', await p.locator('#bioAgree').count() === 1 && /Tick the box/.test(await p.textContent('#toast')));
  await p.check('#bioAgree'); await p.click('#bioRegGo'); await p.waitForTimeout(2500);
  let st = await staff();
  check('face registered: 3 × 128 numbers, no photo, no fingerprint', st?.face?.d?.length === 3 && st.face.d.every((d) => d.length === 128) && st.face.v === 'fapi128-1' && !st.finger && !st.bioPhone && !JSON.stringify(st.face).includes('data:'), JSON.stringify(st && Object.keys(st)));
  check('staff list shows 🙂 Registered', /🙂 Registered/.test(await p.textContent('[data-reg]')), await p.textContent('[data-reg]'));
  await p.click('[data-acc]'); await p.waitForSelector('#acc-hr');
  check('Access shows the face only', /Face: ✅ Registered/.test(await p.textContent('#regBox')) && await p.locator('#regFinger').count() === 0 && await p.locator('#regFace').count() === 1 && !/[Ff]ingerprint/.test(await p.textContent('#dlg')), await p.textContent('#dlg'));
  await p.check('#acc-hr'); await p.check('#acc-screens'); await p.click('#accSave'); await p.waitForTimeout(500);
  check('access ticks saved', JSON.stringify((await staff()).access) === '{"hr":true,"screens":true}');
  await p.goto('http://localhost:8765/lock-test.html#home-attendance'); await p.waitForTimeout(1500);
  check('attendance says checked by face, no fingerprint', /checked by face/.test(await p.textContent('#attView')) && !/[Ff]ingerprint/.test(await p.textContent('#attView')));
  await p.click('[data-staff] [data-act="in"]'); await p.waitForTimeout(400);
  check('clock in opens the live blink check', await p.locator('#blinkBox').count() === 1, await p.textContent('#dlg'));
  next = ['rico5.png']; await p.waitForTimeout(2000);
  check('clocked in by face, selfie kept on the phone', (await recs()).some((r) => r.type === 'in' && r.method === 'face' && (!r.photo || (r.photo.device && r.photo.url.startsWith('data:')))), JSON.stringify((await recs()).map((r) => [r.type, r.method])));
  await p.evaluate(() => { window.__live = 'ana'; }); await p.click('[data-staff] [data-act="cb"]'); await p.waitForTimeout(1500);
  check('another person\'s face is refused, then the staff password is asked', /not recognised/.test(await p.textContent('#toast')) && await p.locator('#attPin').count() === 1, await p.textContent('#toast'));
  await p.fill('#attPin', '1234'); await p.getByRole('button', { name: /Continue/ }).click(); await p.waitForTimeout(800);
  check('coffee break saved with the password', (await recs()).some((r) => r.type === 'cb' && r.method === 'pin'));
  await p.evaluate(() => { window.__live = 'photo'; }); await p.click('[data-staff] [data-act="cbe"]'); await p.waitForTimeout(2600);
  check('a photo that never blinks is refused (no blink seen), then the password', /No blink seen/.test(await p.textContent('#toast')) && await p.locator('#attPin').count() === 1, await p.textContent('#toast'));
  await p.fill('#attPin', '1234'); await p.getByRole('button', { name: /Continue/ }).click(); await p.waitForTimeout(800);
  await p.evaluate(() => { window.__live = 'swap'; }); await p.click('[data-staff] [data-act="out"]'); await p.waitForTimeout(1500);
  check('a face swapped in after the blink is refused', /face changed/.test(await p.textContent('#toast')), await p.textContent('#toast'));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const ep = await p.evaluate(() => [window.__kwFace.eyeP(new Array(576).fill(0)), window.__kwFace.eyeP(Array.from({ length: 576 }, (_, i) => Math.sin(i)))]);
  check('the eye reader gives a number between 0 and 1', ep.every((x) => x >= 0 && x <= 1 && Number.isFinite(x)), JSON.stringify(ep));
  await p.evaluate(() => { window.__live = 'pstill'; }); await p.click('[data-staff] [data-act="out"]'); await p.waitForTimeout(2600);
  check('eye reader: half-shut eyes that never open and close are not a blink', /No blink seen/.test(await p.textContent('#toast')), await p.textContent('#toast'));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__live = 'peye'; }); await p.click('[data-staff] [data-act="out"]'); await p.waitForTimeout(1500);
  check('eye reader: open, closed, open again = a blink, clocked out', /Clock out/.test(await p.textContent('#toast')), await p.textContent('#toast'));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__live = 'rico'; });
  await p.reload(); await p.waitForTimeout(2000); await p.goto('http://localhost:8765/lock-test.html#home-hr'); await p.waitForTimeout(900);
  check('HR locked again after a reload', await p.locator('#hrLocked').count() === 1);
  await p.click('#hrUnlock'); await p.waitForSelector('#accBtn');
  check('the HR lock offers staff with access by face', /Staff with access \(face\)/.test(await p.textContent('#accBtn')));
  await p.click('#accBtn'); await p.waitForTimeout(1500);
  check('staff with HR access open HR with their face', await p.locator('#hrLocked').count() === 0 && await p.locator('h1', { hasText: 'Staff & HR' }).count() === 1);
  check('no page errors', !errors.length, errors.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); })();
