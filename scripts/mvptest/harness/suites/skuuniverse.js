// SKU universe (owner's request, 2026-12-15): one checked product list for all stores. Store side: Shelf Scan picks from it, a
// misspelled name read from the shelf finds its product, counts are marked as an estimate, the owner fixes names (✏️). Super Admin
// side: the starter list (all "to check"), a person corrects spelling and approves, store corrections arrive (learned.sku), typos and
// look-alikes are flagged, merge.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.', IMG = path.join(DIR, 'fake-receipt.png');
  // ----- store owner: Shelf Scan with the SKU universe -----
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); localStorage.setItem('kw-ai-auto', 'off'); window.__asked = [];
    // strip 0: the store's own brand · strip 1: "Young's Town" (KELSON's product list) · strip 2: "Argentna" (misspelled) · the rest: none
    let reads = 0; const said = () => [window.__ownWord, "Young's Town", 'Argentna'];
    const answer = (image, user) => {
      if (/Write the brand name exactly/.test(user)) { const i = reads++; window.__last = i; return said()[i] || 'none'; }
      if (/Choose one:/.test(user)) { window.__asked.push(user); const i = window.__last, w = { 0: window.__ownWord, 1: "Young's Town", 2: 'Argentina' }[i];
        const opts = [...user.matchAll(/([A-H])\. ([^\n]+?)(?=  [A-H]\. |\n)/g)], hit = w && opts.find((m) => m[2].toLowerCase() === w.toLowerCase());
        return hit ? hit[1] : (opts.find((m) => /none of these/.test(m[2])) || [])[1] || 'none'; }
      return 'ok'; };
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', size: 1, got: 0, total: 1, ramGB: 8, err: '' }),
      generate: (id, image, system, user) => { setTimeout(() => window.__kwAIev('done', id, answer(image, user)), 5); return 'queued'; },
      stop() {}, download: () => 'started', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(2500);
  const ownName = await p.locator('.view .list li .trunc').first().innerText().catch(() => ''); await p.evaluate((w) => { window.__ownWord = w; }, ownName.split(/\s+/)[0]);
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1500);
  await p.locator('.app', { hasText: 'Scanner' }).click(); await p.click('#scShelf'); await p.waitForSelector('#ssCard'); await p.selectOption('#ssRows', '1');
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#ssTake')]); await fc.setFiles(IMG);
  await p.waitForSelector('#ssList', { timeout: 60000 }).catch(() => {});
  const asked = await p.evaluate(() => window.__asked);
  T(asked.some((u) => /Young's Town/.test(u)) && asked.some((u) => /Argentina/.test(u)), 'brands from the SKU universe are offered when the read matches them', asked.join(' || '));
  const rows = await p.$$eval('#ssList .ss-row', (a) => a.map((x) => x.innerText));
  T(rows.some((r) => /Young's Town Sardines in Tomato Sauce 155g/.test(r) && /in KELSON's product list/.test(r)), 'a universe product shows with its checked name', rows.join(' || '));
  T(rows.some((r) => /Argentina Corned Beef 150g/.test(r)), 'a misspelled read ("Argentna") finds its product in the universe', rows.join(' || '));
  T(/only an estimate to guide you/.test(await p.innerText('#ssEstimate').catch(() => '')), 'the counts are marked as an estimate to guide the owner, who corrects them');
  T(rows.some((r) => /seen: ~\d/.test(r)), 'counts shown with ~ (about)', rows.join(' || '));
  const first = p.locator('#ssList .ss-row').first();
  if (await first.locator('.ss-pick').count()) { await first.locator('.ss-pick').selectOption({ index: 1 }); await p.waitForTimeout(300); }
  p.once('dialog', (d) => d.accept('Fixed Name Test 155g')); await p.locator('#ssList .ss-row').first().locator('.ss-fix').click(); await p.waitForTimeout(300);
  T(/Fixed Name Test 155g/.test(await p.locator('#ssList .ss-row').first().innerText()), 'the owner fixes a name with ✏️');
  await p.click('#ssSave'); await p.waitForTimeout(1500);
  const sug = await p.evaluate(() => JSON.parse(localStorage.getItem('kw-skusug') || '[]'));
  T(sug.some((x) => x[1] === 'Fixed Name Test 155g'), 'the fix is kept for the Super Admin (only goes up with "Help KELSON learn")', JSON.stringify(sug));
  await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(1500);
  T(/Fixed Name Test 155g/.test(await p.innerText('.view')), 'Save renamed the store\'s own product');
  await ctx.close();
  // ----- Super Admin: the SKU universe page -----
  const c2 = await b.newContext({ viewport: { width: 1280, height: 900 } }); await c2.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-layout', 'desktop'); });
  const d = await c2.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.on('dialog', (x) => x.accept());
  await d.evaluate(() => localStorage.setItem('kw-admin-skuview', 'list'));
  await d.goto('http://localhost:8765/lock-test.html#admin-skus'); await d.waitForTimeout(1500); await d.reload(); await d.waitForTimeout(1200);
  T(await d.locator('#skuStarter').count() === 1, 'empty list offers the starter list');
  await d.click('#skuStarter'); await d.waitForTimeout(800);
  T(/20 products/.test(await d.innerText('#skuCount')) && /20 to check/.test(await d.innerText('#skuToCheck')), 'starter list: 20 products, all to check', await d.innerText('#skuCount'));
  const r0 = d.locator('#skuList .skuRow').first(); await r0.locator('input').nth(1).fill('Corned Beef Classic'); await r0.locator('.skuOk').click(); await d.waitForTimeout(800);
  T(/19 to check/.test(await d.innerText('#skuToCheck')) && /Corned Beef Classic/.test(await d.evaluate(() => JSON.stringify([...window.__store.entries()].find(([k]) => k === 'network/skus')?.[1] || ''))), 'a person corrects the spelling and marks it checked');
  // a store owner's correction arrives (learned.sku), the Super Admin fixes the spelling and approves it
  await d.evaluate(async () => { const db = await window.claude.use('db');
    await db.doc('stores/zzsku').set({ name: 'Test store', country: 'PH', share: { learn: true }, learned: { sku: [['Argentna Corned Beef', 'Argentna Corned Beef 175g', '']] } }); });
  await d.goto('http://localhost:8765/lock-test.html#admin-skus'); await d.waitForTimeout(1200);
  T(await d.locator('#skuSug li').count() === 1, 'a store owner\'s correction shows to check');
  await d.locator('#skuSug li input').fill('Argentina Corned Beef 175g'); await d.locator('#skuSug .skuApprove').click(); await d.waitForTimeout(800);
  const net = await d.evaluate(() => [...window.__store.entries()].find(([k]) => k === 'network/skus')?.[1]?.items || []);
  const made = net.find((x) => /Argentina/.test(x.brand) && /175g/.test(x.name + x.size));
  T(made && made.ok && (made.alias || []).includes('Argentna Corned Beef'), 'approved with the corrected spelling; the store\'s spelling kept as "also written"', JSON.stringify(made));
  T(await d.locator('#skuSug li').count() === 0, 'nothing left to check from stores');
  // a typo in the list is flagged; look-alikes can be merged
  await d.evaluate(async () => { const db = await window.claude.use('db'); const v = [...window.__store.entries()].find(([k]) => k === 'network/skus')[1];
    await db.doc('network/skus').set({ ...v, items: [...v.items, { id: 'typo1', brand: '555', name: 'Sardnes', variant: 'in Tomato Sauce', size: '155g', cat: 'Canned goods', alias: [], ok: false }] }); });
  await d.waitForTimeout(800);
  T(/Spelling\? “sardnes” → “sardines”/.test(await d.innerText('#skuAdmin')), 'a word one letter off a common word is flagged for a person to fix');
  T(await d.locator('#skuDup li').count() >= 1, 'look-alike products are offered for merging');
  await d.locator('#skuDup li button').first().click(); await d.waitForTimeout(800);
  const after = await d.evaluate(() => [...window.__store.entries()].find(([k]) => k === 'network/skus')?.[1]?.items || []);
  T(after.length === net.length && after.some((x) => (x.alias || []).some((a) => /Sardnes/.test(a)) || /Sardnes/.test(x.name)), 'merge keeps one product and its other spelling', after.length + ' vs ' + net.length + ' ' + JSON.stringify(after.slice(-3)));
  T(errs.length === 0, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
