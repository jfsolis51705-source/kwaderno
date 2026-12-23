// F&B store hours (owner, 2026-12-20): open/closed, hours, cashier and shift in POS; the first sale opens the store when nobody
// pressed Open; before opening, after closing or after Close store a sale needs the manager (owner PIN or manager QR).
const { chromium } = require('playwright');
const crypto = require('crypto');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const at = (hh, mm = 0) => new Date(2026, 11, 20, hh, mm, 0);
  const ctx = await b.newContext({ viewport: { width: 1366, height: 820 } }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'desktop'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  await d.clock.setFixedTime(at(12));
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
  T((await d.locator('#opsBar').count()) === 1, 'a sari-sari store has the store-hours bar too (every store, owner 2026-12-21)');
  await d.evaluate(async () => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: 'food-pay' }); }); await d.waitForTimeout(500);
  const bar = async () => (await d.locator('#opsBar').textContent()) || '';
  T(/Not opened yet/.test(await bar()) && /Set hours/.test(await bar()) && /Morning/.test(await bar()), 'food POS shows status, "Set hours" and shift', await bar());
  const sales = () => d.evaluate(() => [...window.__store.entries()].filter(([k]) => k.startsWith('sales/')).map(([, v]) => v).sort((a, b) => String(a.at || a.createdAt).localeCompare(String(b.at || b.createdAt))));
  const sell = async () => { await d.locator('.tile').nth(0).click(); await d.waitForTimeout(150); await d.waitForTimeout(250); await d.locator('.pos-side button', { hasText: /^Charge/ }).click({ force: true }); await d.waitForTimeout(900); };
  const n0 = (await sales()).length;
  await sell();
  const rc = await d.locator('#dlg[open]').textContent().catch(() => '');
  if (await d.locator('#dlg[open]').count()) await d.evaluate(() => document.getElementById('dlg').close()); await d.waitForTimeout(300);
  let s = await sales();
  T(s.length === n0 + 1 && s[s.length - 1].shift === 'Morning', 'nobody pressed Open: the first sale goes through (Morning shift)', JSON.stringify(s[s.length - 1] || {}).slice(0, 200));
  T(/🟢 Open/.test(await bar()), 'the store now shows Open', await bar());
  T(!/Cashier:/.test(rc) || /Morning shift/.test(rc), 'receipt shows the shift', rc);
  // cashier
  await d.locator('#opsBar').click(); await d.waitForSelector('#opsDlg'); await d.fill('#opsCashier', 'Ana'); await d.locator('#opsSave').click(); await d.waitForTimeout(300);
  T(/Ana/.test(await bar()), 'cashier name shows in the bar', await bar());
  await sell(); const rc2 = await d.locator('#dlg[open]').textContent().catch(() => '');
  if (await d.locator('#dlg[open]').count()) await d.evaluate(() => document.getElementById('dlg').close()); await d.waitForTimeout(300);
  s = await sales(); T(s[s.length - 1].cashier === 'Ana', 'the sale keeps the cashier', JSON.stringify(s[s.length - 1]).slice(0, 200));
  T(/Cashier: Ana · Morning shift/.test(rc2), 'the receipt shows cashier and shift', rc2.slice(0, 300));
  // close store → blocked, needs manager
  await d.locator('#opsBar').click(); await d.waitForSelector('#opsDlg'); await d.locator('#opsClose').click(); await d.waitForTimeout(200);
  if (await d.locator('#dlg[open] button', { hasText: /^Yes|Close/ }).count()) await d.locator('#dlg[open] button', { hasText: /^Yes|Close/ }).last().click(); await d.waitForTimeout(300);
  T(/🔴 Closed/.test(await bar()), 'Close store shows Closed', await bar());
  const n1 = (await sales()).length; await sell();
  T(await d.locator('#mgrApprove').count() === 1 && (await sales()).length === n1, 'a sale after Close store waits for the manager');
  T(/No manager password or QR yet/.test(await d.locator('#mgrApprove').textContent()), 'with no PIN and no QR it says how to set one up');
  await d.evaluate(() => document.getElementById('dlg').close());
  // who opens the POS: add a manager with a password and a QR card
  await d.locator('#opsBar').click(); await d.waitForSelector('#opsDlg'); await d.locator('#opsHoursBtn').click(); await d.waitForSelector('#opsHours');
  await d.fill('#opPName', 'Bea'); await d.selectOption('#opPRole', 'manager'); await d.fill('#opPPw', '1234'); await d.locator('#opPAdd').click(); await d.waitForTimeout(300);
  T(/too short or too easy/.test(await d.locator('#opsHours').textContent()), 'an easy password is refused');
  await d.fill('#opPPw', 'kusina88'); await d.locator('#opPAdd').click(); await d.waitForTimeout(700);
  T(await d.locator('#mgrQr .kid-qr svg').count() === 1 && await d.locator('#mgrQr .kid').count() === 1 && await d.locator('#qrBack').count() === 0, 'the QR card is one ID-size card with one code (owner, 2026-12-21)');
  T(!(await d.locator('#qrPrint').isVisible()) && await d.locator('#qrOk').isVisible(), 'the card shows first; Print waits for "Looks right"');
  await d.click('#qrOk'); T(await d.locator('#qrPrint').isVisible() && await d.locator('#qrSave').isVisible() && await d.locator('#qrOk').count() === 0, 'after "Looks right", Print and Save show');
  const front = await d.locator('#qrFront').getAttribute('data-code'), back = front;
  await d.fill('#opsOpenT', '09:00'); await d.fill('#opsCloseT', '21:00'); await d.fill('#opsShifts', 'Day 09:00, Late 15:00'); await d.locator('#opsHoursSave').click(); await d.waitForTimeout(500);
  const ops = await d.evaluate(() => window.__store.get('store/profile').ops);
  const pp = (ops.people || [])[0] || {};
  T(ops.open === '09:00' && ops.close === '21:00' && ops.shifts.length === 2 && pp.name === 'Bea' && pp.role === 'manager' && /^[0-9a-f]{64}$/.test(pp.qf) && !pp.qb && pp.pw && pp.pw.hash.length === 64
    && !JSON.stringify(ops).includes('KELSON-POS') && !JSON.stringify(ops).includes('kusina88'), 'hours, shifts and the manager are saved as hashes only', JSON.stringify(ops).slice(0, 300));
  // the store was closed: the POS now waits for a manager, supervisor or owner
  T(await d.locator('#posGate').count() === 1 && await d.locator('.tile').count() === 0, 'opening the POS needs a manager, supervisor or owner');
  const scanQr = async (code) => { await d.locator('#mgrQr:visible').last().click(); await d.waitForTimeout(700);
    const ty = d.locator('button', { hasText: /Type the number/ }); if (await ty.count()) { await ty.first().click(); await d.waitForTimeout(500); }
    const box = (await d.locator('#bcTyped').count()) ? '#bcTyped' : '#xsTyped'; await d.fill(box, code); await d.locator(box).press('Enter'); await d.waitForTimeout(900);
    await d.evaluate(() => { const g = document.getElementById('dlg'); if (g.open && !g.querySelector('#mgrApprove')) g.close(); }); }; // the test browser has no camera: its "camera didn't open" box comes back
  T(await d.locator('#posGate #mgrQr').count() === 1 && await d.locator('#posGate #mgrPhone').count() === 1 && await d.locator('#posGate #mgrPass').count() === 1, 'Open the POS: password, QR ID card and fingerprint / phone lock');
  await scanQr('KELSON-POS-wrong');
  T(await d.locator('#posGate').count() === 1 && /isn't on the list/.test(await d.locator('#posGate').textContent()), 'an unknown QR card is refused');
  for (let k = 0; k < 3 && !(await d.locator('.tile').count()); k++) { await scanQr(front); await d.waitForSelector('.tile', { timeout: 3000 }).catch(() => {}); }
  T(await d.locator('#posGate').count() === 0 && await d.locator('.tile').count() > 0, 'the QR card opens the POS');
  T(/Locked/.test(await d.locator('#posLock').textContent()) && await d.locator('#posHome').count() === 0 && !(await d.evaluate(() => document.documentElement.classList.contains('posbar'))), 'the opened POS is locked: no Home, no menu bar');
  const n2 = (await sales()).length; await sell(); if (await d.locator('#dlg[open]').count()) await d.evaluate(() => document.getElementById('dlg').close()); await d.waitForTimeout(300);
  T((await sales()).length === n2 + 1, 'selling works after the POS is opened');
  const lb = await d.locator('#posLock').boundingBox(); await d.mouse.move(lb.x + 10, lb.y + 10); await d.mouse.down(); await d.waitForTimeout(1700); await d.mouse.up(); await d.waitForSelector('#mgrApprove');
  await d.fill('#mgrPass', 'nope99'); await d.locator('#mgrPassGo').click(); await d.waitForTimeout(400);
  T(/Wrong password/.test(await d.locator('#dlg').textContent()), 'a wrong password does not unlock');
  await d.fill('#mgrPass', 'kusina88'); await d.locator('#mgrPassGo').click(); await d.waitForTimeout(600);
  T(await d.locator('#posHome').count() === 1 && !/Locked/.test(await d.locator('#posLock').textContent()), "the manager's password unlocks the POS");
  // close the store again: the same card opens the POS again
  await d.locator('#opsBar').click(); await d.waitForSelector('#opsDlg'); await d.locator('#opsClose').click(); await d.waitForTimeout(200);
  if (await d.locator('#dlg[open] button', { hasText: /^Close store/ }).count()) await d.locator('#dlg[open] button', { hasText: /^Close store/ }).last().click(); await d.waitForTimeout(400);
  T(await d.locator('#posGate').count() === 1, 'after Close store the POS must be opened again');
  for (let k = 0; k < 3 && !(await d.locator('.tile').count()); k++) { await scanQr(back); await d.waitForSelector('.tile', { timeout: 3000 }).catch(() => {}); }
  T(await d.locator('.tile').count() > 0 && /Locked/.test(await d.locator('#posLock').textContent()), 'the card opens the POS again (locked to the POS)');
  // early and late, with the owner PIN as the password
  const ownerPin = async () => { const salt = 'ts'; const hash = crypto.createHash('sha256').update(salt + ':2580').digest('hex');
    await d.evaluate(async (l) => { const db = await window.claude.use('db'); const br = window.__store.get('store/branches') || { list: [] }; await db.doc('store/branches').set({ ...br, ownerLock: l }); }, { salt, hash }); };
  for (const [hh, re, lbl] of [[7, /isn't open yet \(opens at 9:00 AM\)/, 'before opening'], [22, /closed \(closed at 9:00 PM\)/, 'after closing']]) {
    await d.clock.setFixedTime(at(hh)); await d.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('kw-ops:') || k === 'kw-poslock') localStorage.removeItem(k); }); await d.reload(); await d.waitForSelector('.tile');
    await d.evaluate(async () => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, bizType: 'food-pay', ops: { open: '09:00', close: '21:00', shifts: [['Day', '09:00'], ['Late', '15:00']] } }); }); await ownerPin(); await d.waitForTimeout(500);
    T(await d.locator('#posGate').count() === 1, lbl + ': the POS waits to be opened');
    await d.fill('#mgrPass', '2580'); await d.locator('#mgrPassGo').click(); await d.waitForTimeout(500);
    T(await d.locator('.tile').count() > 0 && /🔴/.test(await bar()), lbl + ': the owner password opens the POS; the bar is red', await bar());
    const n = (await sales()).length; await sell();
    const t = await d.locator('#mgrApprove').textContent().catch(() => '');
    T(re.test(t) && (await sales()).length === n, lbl + ': no sale without the manager', t.slice(0, 200));
    await d.fill('#mgrPass', '1111'); await d.locator('#mgrPassGo').click(); await d.waitForTimeout(300);
    T((await sales()).length === n && /Wrong password/.test(await d.locator('#dlg').textContent()), lbl + ': a wrong password is refused');
    await d.fill('#mgrPass', '2580'); await d.locator('#mgrPassGo').click(); await d.waitForTimeout(1200);
    if (await d.locator('#dlg[open]').count()) await d.evaluate(() => document.getElementById('dlg').close());
    T((await sales()).length === n + 1, lbl + ': the owner password lets the sale through', (await sales()).length + ' vs ' + n);
  }
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
