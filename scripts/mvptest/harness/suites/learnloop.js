// New learning is tested inside the app, then goes to the Super Admin and on to Claude for the next version.
// Checks: Text Scan keeps the owner's checked notes on the phone; a new learning pack is tested on them (and on the store's
// receipts and bills) before it is used, and held back if it reads them worse; only counts and store-word fixes are shared
// (with "Help KELSON learn"), never names; the Super Admin sees the tests and hands the next version to Claude.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-learn', 'on'); localStorage.setItem('kw-learn-at', String(Date.now()));
    window.__LEARN_URL = 'http://kw.test/learn/pack.json'; });
  let served = null; await ctx.route('http://kw.test/learn/pack.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(served) }));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  const db = (fn, ...a) => p.evaluate(async ([src, a]) => { const db = await window.claude.use('db'); return (0, eval)('(' + src + ')')(db, ...a); }, [fn.toString(), a]);
  const summary = () => p.evaluate(() => [...window.__store.entries()].find(([k, v]) => /^stores\/[^/]+$/.test(k) && v.ownerStore)?.[1] || null);
  // the owner copied three Text Scan notes after checking them (what the phone read → what they kept)
  await p.evaluate(() => localStorage.setItem('kw-handpairs', JSON.stringify([
    { raw: 'utg 3\nAling Rnia', final: 'utang 3\nAling Rina', at: 1 }, { raw: 'byad 2', final: 'bayad 2', at: 2 }])));
  T((await p.evaluate(() => window.kwLearn.fix('utg 5').text)) === 'utang 5', "the store's own checked fix is used on this phone");
  // a good pack and a bad pack, each tested on the phone before use
  const base = { v: 5, date: '2026-12-13', billers: [], words: [], tips: { bill: [], receipt: [], text: [] }, hand: { words: [], fixes: [] } };
  const good = await p.evaluate((pk) => window.kwLearn.test(pk), { ...base, hand: { words: [], fixes: [['utg', 'utang']] } });
  T(good.n >= 2 && good.better >= 1 && !good.worse && !good.held, 'a pack that reads the owner\'s notes better passes the test', JSON.stringify(good));
  const bad = await p.evaluate((pk) => window.kwLearn.test(pk), { ...base, hand: { words: [], fixes: [['byad', 'beli']] } });
  T(bad.worse >= 1 && bad.held, 'a pack that reads them worse is held back', JSON.stringify(bad));
  served = { ...base, v: 6, hand: { words: [], fixes: [['byad', 'beli']] } };
  T((await p.evaluate(() => window.kwLearn.now())) === 'held' && (await p.evaluate(() => window.kwLearn.pack()?.v ?? null)) !== 6, 'the site pack that tested worse is not used');
  served = { ...base, v: 7, hand: { words: [], fixes: [['utg', 'utang']] } };
  T((await p.evaluate(() => window.kwLearn.now())) === 'new' && (await p.evaluate(() => window.kwLearn.pack()?.v)) === 7, 'the pack that tested better is used');
  // shared with the Super Admin only with "Help KELSON learn": counts, and fixes to store words only
  await p.evaluate(() => localStorage.setItem('kw-scanfb', JSON.stringify([{ kind: 'receipt', by: 'phoneai', v: 'ok', fields: [], fixes: [] }, { kind: 'receipt', by: 'phoneai', v: 'wrong', fields: ['lines'], fixes: [] },
    { kind: 'text', by: 'phone', v: 'edit', fields: [], fixes: [['Rnia', 'Rina']] }])));
  await db(async (db) => { const prof = (await db.doc('store/profile').get()).data() || {}; await db.doc('store/profile').set({ ...prof, share: { learn: true, sales: false, at: new Date().toISOString() } }); });
  await p.waitForTimeout(4500);
  const L = (await summary())?.learned;
  T(L && L.hand.some(([f, t]) => f === 'utg' && t === 'utang') && L.hand.some(([f, t]) => f === 'byad' && t === 'bayad'), 'store-word handwriting fixes are shared', JSON.stringify(L));
  T(L && !/rina|rnia/i.test(JSON.stringify(L)), 'a person\'s name is never shared', JSON.stringify(L));
  T(L && L.test && L.test.v === 7 && L.test.n >= 2 && Object.keys(L.test).sort().join() === 'better,held,n,v,worse', 'the phone\'s pack test is shared as counts only', JSON.stringify(L?.test));
  T(!JSON.stringify(L).includes('utg 3'), 'the notes themselves never leave the phone');
  T(L && L.scan?.receipt?.phoneai?.ok === 1 && L.scan.receipt.phoneai.wrong === 1 && L.scan.text?.phone?.edit === 1, 'the ✅ / ❌ / ✏️ counts are shared', JSON.stringify(L?.scan));
  await db(async (db) => db.doc('stores/zzstore3').set({ name: 'Third store', country: 'PH', share: { learn: true }, learned: { hand: [['sukil', 'sukli']], test: { v: 7, n: 9, better: 4, worse: 1, held: false } } }));
  await db(async (db) => db.doc('admin/buildlog').set({ at: '2026-12-13T10:00:00Z', ok: true, v: 7, site: 'v48', note: 'tests passed' }));
  // Super Admin
  await p.goto('http://localhost:8765/phone-test.html#admin-learned'); await p.waitForSelector('#nextVersion', { timeout: 15000 }).catch(() => {});
  const q = await p.textContent('#learnQueue').catch(() => '');
  T(/sukil/.test(q) && /Handwriting fix/.test(q), 'the Super Admin sees handwriting fixes to check', q);
  const nt = await p.textContent('#nextTests').catch(() => '');
  T(/#7/.test(nt) && /2/.test(nt), 'the Super Admin sees how each pack tested on stores\' phones', nt);
  T(/Receipt Scan/.test(await p.textContent('#scanChecks').catch(() => '')) && /Gemma 4/.test(await p.textContent('#scanChecks').catch(() => '')) && /50%/.test(await p.textContent('#scanChecks').catch(() => '')), 'the Super Admin sees each reader\'s ✅ / ❌ / ✏️ counts', await p.textContent('#scanChecks').catch(() => ''));
  T(/published/.test(await p.textContent('#nextLog').catch(() => '')) && /v48/.test(await p.textContent('#nextLog').catch(() => '')), "Claude's last build is shown");
  await p.locator('.learnRow', { hasText: 'sukil' }).locator('.learnOk').click(); await p.waitForTimeout(900);
  const net = await p.evaluate(() => window.__store.get('network/learned'));
  T(net?.hand?.fixes?.some(([f, t]) => f === 'sukil' && t === 'sukli'), 'Share: the fix goes to every store', JSON.stringify(net));
  T((await p.evaluate(() => window.kwLearn.fix('sukil 20').text)) === 'sukli 20', "every store's Text Scan fixer uses it");
  T(/1 approved, not yet in the app/.test(await p.textContent('#nextWaiting').catch(() => '')), 'approved learning not yet in the app is counted');
  await p.fill('#nextNote', 'more <b>biller</b> names'); await p.click('#nextSend'); await p.waitForTimeout(800);
  const nb = await p.evaluate(() => window.__store.get('admin/nextbuild'));
  T(nb && nb.at && /^more .*biller.* names$/.test(nb.note) && !/[<>]/.test(nb.note), '"Send to Claude" saves the request for the next version', JSON.stringify(nb));
  T(/waiting for Claude/.test(await p.textContent('#nextReq').catch(() => '')), 'the request shows as waiting');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED · errors: ' + (errs.length || 'none') : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
