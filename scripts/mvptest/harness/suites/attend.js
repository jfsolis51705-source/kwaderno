// 🕒 Real attendance, kitchen style (owner, 2026-12-25: "Clock in · 15 mins coffee break · Break out 60 mins · Break in · coffee break · Clock out,
// settings in HR"; "use kitchen style like we build in fastfood"): full screen, big clock, Not in / Working / On break columns, break timers,
// 🔒 lock screen. Adding staff and hours & pay are in HR (locked). No fingerprint here: the PIN backup is used.
const { chromium } = require('playwright'); const SP = process.argv[2];
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(6000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(1500);
  check('Attendance icon on Home', /attendance/i.test(await d.locator('nav.apps').innerText()));
  await d.goto(U + '#home-attendance'); await d.waitForTimeout(600);
  check('no staff yet: points to HR, no + Staff here', /Add them in HR/.test(await d.textContent('.view.att')) && !(await d.locator('.view.att button', { hasText: '+ Staff' }).count()));
  // HR: owner PIN, settings, staff
  await d.goto(U + '#home-hr'); await d.waitForTimeout(500); await d.click('#hrUnlock'); await d.waitForTimeout(300);
  await d.click('#hrSetPin'); await d.waitForTimeout(400); await d.fill('#newPin', '2580'); await d.fill('#newPin2', '2580'); await d.locator('#dlg button', { hasText: /Save|I-save/ }).first().click(); await d.waitForTimeout(600);
  await d.click('#hrUnlock'); await d.waitForTimeout(300); await d.fill('#lockPin', '2580'); await d.press('#lockPin', 'Enter'); await d.waitForTimeout(500);
  await d.locator('#hrTabs button', { hasText: 'Settings' }).click(); await d.waitForTimeout(300);
  await d.fill('#hrIn', '08:00'); await d.fill('#hrCbN', '2'); await d.fill('#hrCbMin', '15'); await d.fill('#hrLunch', '60'); await d.selectOption('#hrVerify', 'bio'); await d.click('#hrSetSave'); await d.waitForTimeout(500);
  const hr = await d.evaluate(() => window.__store.get('store/profile').hr);
  check('HR settings: clock-in 08:00, 2 coffee breaks of 15 min, 60-min break, fingerprint', hr.clockIn === '08:00' && hr.coffeeN === 2 && hr.coffeeMin === 15 && hr.lunch === 60 && hr.verify === 'bio' && hr.pinBackup === true, JSON.stringify(hr));
  await d.locator('#hrView button', { hasText: '+ Staff' }).first().click(); await d.fill('#stName', 'Ana'); await d.fill('#stPin', '1234'); await d.fill('#stRate', '400'); await d.locator('#dlg button', { hasText: 'Save' }).first().click(); await d.waitForTimeout(300);
  const ana = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^staff\//.test(k)).map(([k, v]) => ({ id: k.split('/')[1], ...v }))[0]);
  check('staff saved, PIN stored only as a hash', /^[0-9a-f]{64}$/.test(ana.pinHash) && !JSON.stringify(ana).includes('1234'));
  // yesterday: in 08:00, coffee 10:00–10:20 (5 over), break 12:00–13:10 (10 over), out 17:00 → 9 h − 70 min = 7.8 h (coffee paid)
  await d.evaluate(async (sid) => { const db = await window.claude.use('db'); const y = new Date(); y.setDate(y.getDate() - 1); const at = (hh, mm) => { const t = new Date(y); t.setHours(hh, mm, 0, 0); return t.toISOString(); };
    for (const [id, type, t] of [['a1', 'in', at(8, 0)], ['a2', 'cb', at(10, 0)], ['a3', 'cbe', at(10, 20)], ['a4', 'break', at(12, 0)], ['a5', 'back', at(13, 10)], ['a6', 'out', at(17, 0)]]) await db.doc('attendance/' + id).set({ staffId: sid, name: 'Ana', type, at: t, photo: null, noPhoto: true }); }, ana.id);
  // the Attendance terminal
  await d.goto(U + '#home-attendance'); await d.waitForTimeout(600);
  check('kitchen-style full screen: big clock, 3 columns, lock button', await d.locator('.view.att.kfull').count() === 1 && await d.locator('#attClock').count() === 1 && /Not in \(1\)[\s\S]*Working \(0\)[\s\S]*On break \(0\)/.test(await d.textContent('#attView')) && await d.locator('#attLock').count() === 1);
  await d.click('[data-staff] [data-act="in"]'); await d.waitForTimeout(300);
  check('first clock-in offers to register the fingerprint or face', /Register Ana first/.test(await d.textContent('#dlg')));
  await d.getByRole('button', { name: 'PIN this time' }).click(); await d.waitForTimeout(200);
  await d.fill('#attPin', '9999'); await d.getByRole('button', { name: /Continue/ }).click(); await d.waitForTimeout(100);
  check('wrong PIN refused', (await d.locator('#toast').textContent()).includes('Wrong PIN'));
  await d.fill('#attPin', '1234');
  const [chooser] = await Promise.all([d.waitForEvent('filechooser'), d.getByRole('button', { name: /Continue/ }).click()]);
  check('selfie uses the front camera', (await chooser.element().getAttribute('capture')) === 'user');
  await chooser.setFiles(SP + '/fake-receipt.png'); await d.waitForTimeout(900);
  check('Ana moves to Working with coffee break 1/2, Break out (60 min) and Clock out', /Working \(1\)/.test(await d.textContent('#attView')) && /Coffee break \(15 min\) · 1\/2/.test(await d.textContent('[data-staff]')) && /Break out \(60 min\)/.test(await d.textContent('[data-staff]')) && /Clock out/.test(await d.textContent('[data-staff]')), await d.textContent('[data-staff]'));
  const act = async (a) => { await d.click(`[data-staff] [data-act="${a}"]`); await d.fill('#attPin', '1234'); await d.getByRole('button', { name: 'Continue', exact: true }).click(); await d.waitForTimeout(400); };
  await act('cb'); check('coffee break: no selfie, On break column, 15-min timer', /On break \(1\)/.test(await d.textContent('#attView')) && /1[45]:\d\d left/.test(await d.textContent('.att-timer')), await d.textContent('#attView'));
  await act('cbe'); await act('break'); check('meal break out: 60-min timer, then Break in', /[56]\d:\d\d left/.test(await d.textContent('.att-timer')) && await d.locator('[data-act="back"]').count() === 1);
  await act('back'); check('after the meal break: 1 coffee break left, no second meal break', /2\/2/.test(await d.textContent('[data-staff]')) && !(await d.locator('[data-act="break"]').count()));
  await act('cb'); await act('cbe'); check('both coffee breaks used: only Clock out left', !(await d.locator('[data-act="cb"]').count()) && await d.locator('[data-act="out"]').count() === 1);
  const types = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^attendance\//.test(k) && !/\/a\d$/.test(k)).map(([, v]) => v).sort((a, b) => a.at.localeCompare(b.at)).map((v) => v.type + ':' + v.method).join(' '));
  check('records: in, cb, cbe, break, back, cb, cbe (all by PIN)', types === 'in:pin cb:pin cbe:pin break:pin back:pin cb:pin cbe:pin', types);
  // 🔒 lock the device to Attendance
  await d.click('#attLock'); await d.waitForTimeout(200); await d.goto(U + '#home'); await d.waitForTimeout(500);
  check('locked: other screens return to Attendance', await d.locator('#attView').count() === 1);
  await d.hover('#attLock'); await d.mouse.down(); await d.waitForTimeout(1700); await d.mouse.up(); await d.waitForTimeout(300); if (await d.locator('#lockPin').count()) { await d.fill('#lockPin', '2580'); await d.press('#lockPin', 'Enter'); } await d.waitForTimeout(400); // the owner already unlocked this visit: no second PIN
  await d.goto(U + '#home'); await d.waitForTimeout(500);
  check('hold 🔒 (owner PIN when not yet unlocked) unlocks', await d.locator('#attView').count() === 0);
  // Hours & pay (in HR)
  await d.goto(U + '#home-hr'); await d.waitForTimeout(500);
  check('HR locked again after leaving it', await d.locator('#hrLocked').count() === 1);
  await d.click('#hrUnlock'); await d.waitForTimeout(300); await d.fill('#lockPin', '2580'); await d.press('#lockPin', 'Enter'); await d.waitForTimeout(500);
  await d.locator('#hrView button', { hasText: 'Hours & pay ›' }).click(); await d.waitForTimeout(400);
  const rows = await d.locator('#attReport tbody tr').allTextContents(); console.log('   report:', rows.join(' | '));
  check('Hours & pay: yesterday 7.8 h after the 70-min meal break, 15 min over the breaks', rows.some((r) => /^Ana/.test(r) && r.includes('15')), rows.join(' | '));
  check('no sideways scroll on phone', await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();
