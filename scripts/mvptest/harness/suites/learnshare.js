// KELSON AI learns in the store → the Super Admin checks it → every store's KELSON AI gets it.
// The test page's owner is both a store and the Super Admin, so one page plays every part; a second store is added as data.
// Checks: shared only with "Help KELSON learn"; never account numbers or amounts; nothing reaches stores before approval;
// approved items reach KELSON AI's reading hints; "Don't share" keeps an item out.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-learn', 'off'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  const db = (fn, ...a) => p.evaluate(async ([src, a]) => { const db = await window.claude.use('db'); return (0, eval)('(' + src + ')')(db, ...a); }, [fn.toString(), a]);
  const summary = () => p.evaluate(() => [...window.__store.entries()].find(([k, v]) => /^stores\/[^/]+$/.test(k) && v.ownerStore)?.[1] || null);
  // the store learns: a receipt line matched by the owner, and a saved power bill with an account number
  await db(async (db, learn) => { const prof = (await db.doc('store/profile').get()).data() || {};
    await db.doc('store/profile').set({ ...prof, share: { learn, sales: false, at: new Date().toISOString() } });
    await db.doc('store/ocrlearn').set({ pairs: [{ raw: 'mega sdns tmt 155', to: 'p001', at: new Date().toISOString() }] });
    await db.doc('expenses/billX').set({ kind: 'bill', name: 'Kalayaan Power', category: 'power', account: '5566778899', amount: 98050, due: '2026-12-20', repeat: 'monthly', paid: false, deleted: false, at: new Date().toISOString() });
    await db.doc('expenses/billR').set({ kind: 'bill', name: 'Upa kay Aling Nena', category: 'rent', amount: 500000, due: '2026-12-30', repeat: 'monthly', paid: false, deleted: false, at: new Date().toISOString() }); }, false);
  const PN = await p.evaluate(() => window.__store.get('products/p001').name);
  await p.waitForTimeout(4500);
  T(!(await summary())?.learned, '"Help KELSON learn" off: nothing learned is shared', JSON.stringify((await summary())?.learned));
  await db(async (db) => { const prof = (await db.doc('store/profile').get()).data(); await db.doc('store/profile').set({ ...prof, share: { ...prof.share, learn: true } }); });
  await p.waitForTimeout(4500);
  const L = (await summary())?.learned;
  T(L && L.receipt.some(([r, n]) => r === 'mega sdns tmt 155' && n === PN), 'on: receipt shorthand → product name is shared', JSON.stringify(L));
  T(L && L.billers.some(([n, c]) => n === 'Kalayaan Power' && c === 'power'), 'on: the utility biller name is shared', JSON.stringify(L));
  T(L && !JSON.stringify(L).includes('5566778899') && !/98050|980\.5/.test(JSON.stringify(L)), 'never the account number or the amount', JSON.stringify(L));
  T(L && !JSON.stringify(L).includes('Nena'), 'never a rent payee (a person)', JSON.stringify(L));
  // a second store learned the same line
  await db(async (db, pn) => db.doc('stores/zzstore2').set({ name: 'Second store', country: 'PH', share: { learn: true }, learned: { receipt: [['mega sdns tmt 155', pn]], billers: [['Kalayaan Power', 'power']] } }), PN);
  await p.waitForTimeout(800);
  T(!(await p.evaluate(() => window.kwLearn.all().words.length)), 'nothing reaches stores before the Super Admin approves');
  // Super Admin
  await p.goto('http://localhost:8765/phone-test.html#admin-learned'); await p.waitForSelector('#learnAdmin', { timeout: 15000 }).catch(() => {});
  const q = await p.textContent('#learnQueue').catch(() => '');
  T(/mega sdns tmt 155/.test(q) && /learned in 2 stores/.test(q) && /Kalayaan Power/.test(q), 'Super Admin sees what stores learned, with how many stores', q);
  await p.locator('.learnRow', { hasText: 'Kalayaan Power' }).locator('.learnNo').click(); await p.waitForTimeout(800);
  T(!/Kalayaan Power/.test(await p.textContent('#learnQueue').catch(() => '')), "Don't share: the item leaves the list");
  await p.click('#learnOkMany'); await p.waitForTimeout(1000);
  const net = await p.evaluate(() => window.__store.get('network/learned'));
  T(net && net.words.some(([f]) => f === 'mega sdns tmt 155') && !net.billers.some((x) => x.name === 'Kalayaan Power'), 'Share: approved items go to every store (network/learned), rejected ones do not', JSON.stringify(net));
  T(/1 shared with all stores/.test(await p.textContent('#learnShared').catch(() => '')), 'the page counts what is shared');
  // every store's KELSON AI now reads with it
  await p.waitForTimeout(500);
  const hint = await p.evaluate(() => window.kwLearn.hints('receipt'));
  T(hint.toLowerCase().includes('mega sdns tmt 155 = ' + PN.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()), "a store's KELSON AI is handed the approved shorthand", hint.slice(-300));
  // remove it again
  await p.goto('http://localhost:8765/phone-test.html#admin-learned'); await p.waitForSelector('#learnSharedList');
  await p.locator('#learnSharedList button', { hasText: 'Remove' }).first().click(); await p.waitForTimeout(800);
  T(!(await p.evaluate(() => window.__store.get('network/learned').words.length)), 'Remove takes it back from every store');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED · errors: ' + (errs.length || 'none') : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
