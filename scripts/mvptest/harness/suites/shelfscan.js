// Shelf Scan (owner's request, 2026-12-15): Scanner → 📷 Shelf Scan (first tile). KELSON AI on the phone (faked through the real
// bridge) reads the shelf the way it was taught on a real shelf: strips about one can wide; look 1 writes the brand as printed (no list
// to copy); the phone matches it to every known brand; look 2 picks among only those few or "none"; strips next to a confirmed brand
// are asked "same brand or none?"; names no list knows are "new?". Counts are an estimate from the photo's size; the owner corrects
// them, and stock changes only after Save. (The real Gemma 4 run on a real shelf photo: shelfreal.js.)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.', IMG = path.join(DIR, 'fake-receipt.png');
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); window.__aiAsked = [];
    // strip 0: the store's own brand (read, then confirmed) · strip 1: "none", then "same as the neighbour" → yes · strip 2: "none" → no
    // strip 3: "Zebra Crunch" (no list knows it → new?) · strip 4: "Ligo" (KELSON's product list) · the rest: "none"
    const idx = new Map(); let reads = 0;
    const want = { 0: () => window.__ownWord, 1: () => window.__ownWord, 4: () => 'Ligo' };
    const answer = (image, user) => {
      if (/Write the brand name exactly/.test(user)) { const i = reads++; idx.set(image, i); return i === 0 ? window.__ownWord : i === 3 ? 'Zebra Crunch' : i === 4 ? 'Ligo' : 'none'; }
      if (/Choose one:/.test(user)) { const i = idx.get(image), w = want[i] && want[i](); const opts = [...user.matchAll(/([A-H])\. ([^\n]+?)(?=  [A-H]\. |\n)/g)];
        const hit = w && opts.find((m) => m[2].toLowerCase() === String(w).toLowerCase()); return hit ? hit[1] : (opts.find((m) => /none of these/.test(m[2])) || [])[1] || 'none'; }
      return 'ok'; };
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', size: 3398849280, got: 0, total: 3398849280, ramGB: 8, err: '' }),
      generate: (id, image, system, user) => { window.__aiAsked.push({ image: image || '', system, user }); setTimeout(() => window.__kwAIev('done', id, answer(image, user)), 5); return 'queued'; },
      stop() {}, download: () => 'started', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(1500);
  const ownName = await p.locator('.view .list li .trunc').first().innerText().catch(() => ''); const ownWord = ownName.split(/\s+/)[0];
  T(ownWord.length >= 2, 'the test store has products (first: ' + ownName + ')'); await p.evaluate((w) => { window.__ownWord = w; }, ownWord);
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1500);
  await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scShelf');
  const order = await p.$$eval('.scantile', (a) => a.map((x) => x.id));
  T(order[0] === 'scShelf', 'Shelf Scan is the first Scanner tile', order.join(','));
  T(order[order.length - 1] === 'scText' && /still being improved/.test(await p.innerText('#scText')), 'Text Scan moved last, marked as still being improved');
  await p.click('#scShelf'); await p.waitForSelector('#ssCard');
  T(/lime squares/.test(await p.innerText('#ssCard')) && /Nothing changes until you tap Save/.test(await p.innerText('#ssCard')), 'Shelf Scan explains: lime squares, nothing changes until Save');
  T(/offline/.test(await p.innerText('#ssCard')), 'says it reads on the phone, offline');
  await p.selectOption('#ssRows', '2');
  const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#ssTake')]);
  T(!!fc, 'Take photo opens the camera'); if (fc) await fc.setFiles(IMG);
  await p.waitForSelector('#ssReading', { timeout: 8000 }).catch(() => {});
  T(/strip \d+ of \d+|Cutting/.test(await p.textContent('.view').catch(() => '')), 'shows "Looking at strip i of N"', await p.textContent('.view').catch(() => ''));
  await p.waitForSelector('#ssList, #ssNone', { timeout: 60000 }).catch(() => {});
  const asked = await p.evaluate(() => window.__aiAsked.filter((a) => a.image)), look1 = asked.filter((a) => /Write the brand name exactly/.test(a.user)), look2 = asked.filter((a) => /Choose one:/.test(a.user));
  T(look1.length >= 8, 'each shelf row is cut into narrow strips (2 rows → ' + look1.length + ' strips), each read by KELSON AI on the phone', look1.length);
  T(!look1.some((a) => /\d+\. |A\. /.test(a.user)), 'look 1 has no product list to copy: it writes the brand it sees');
  T(look2.length >= 3 && look2.every((a) => (a.user.match(/  [A-H]\. /g) || []).length <= 5 && /none of these/.test(a.user)), 'look 2 offers only the few brands that match (or the neighbour\'s), plus "none"', look2.map((a) => a.user.split('\n')[1]).join(' || '));
  const rows = await p.$$eval('#ssList .ss-row', (a) => a.map((x) => ({ t: x.innerText, n: x.querySelector('.ss-count')?.value, isNew: x.classList.contains('new') })));
  T(rows.length === 3, '3 groups: the store\'s brand (2 strips, one found through its neighbour), Ligo, and one "new?" name', JSON.stringify(rows));
  T(rows.some((r) => /Zebra Crunch/.test(r.t) && r.isNew && /new\?/.test(r.t)), 'a name no list knows is shown as "new?" for the owner to check', JSON.stringify(rows));
  T(rows.some((r) => /Ligo/.test(r.t)), 'a brand from KELSON\'s product list (SKU universe) is found', JSON.stringify(rows));
  T(rows.every((r) => +r.n >= 1) && rows.some((r) => /seen: ~/.test(r.t)), 'each group has an estimated count (~N)', JSON.stringify(rows));
  T(/only an estimate to guide you/.test(await p.innerText('#ssEstimate').catch(() => '')), 'the counts are marked as an estimate for the owner to correct');
  const boxes = await p.$$eval('.ss-box', (a) => a.length); T(boxes === 3, 'one lime square per group on the photo', boxes);
  // brand A: one product → count can be saved; several → the owner picks which one first
  const first = p.locator('#ssList .ss-row').first();
  if (await first.locator('.ss-pick').count()) { await first.locator('.ss-pick').selectOption({ index: 1 }); await p.waitForTimeout(300); }
  const r1 = await p.locator('#ssList .ss-row').first().innerText(), name1 = r1.split('\n')[1]?.replace('✏️', '').trim() || r1.split('\n')[0];
  T(/in the app:/.test(r1) || /new in your store|new\?/.test(r1), 'the first group is now one product (picked if the brand had several)', r1);
  if (/in the app:/.test(r1)) {
    await p.locator('#ssList .ss-row').first().locator('.ss-count').fill('9');
    for (const r of await p.locator('#ssList .ss-row').all()) { if ((await r.locator('.ss-on').count()) && r !== first) {} }
    const second = p.locator('#ssList .ss-row').nth(1); if (await second.locator('.ss-on').count()) await second.locator('.ss-on').uncheck();
    await p.click('#ssSave'); await p.waitForTimeout(1500);
    T(/Saved/.test(await p.innerText('#ssSave')), 'Save → "Saved ✓"');
    await p.goto('http://localhost:8765/phone-test.html#products'); await p.waitForTimeout(1500);
    const prodTxt = await p.textContent('.view'), esc = name1.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    T(new RegExp(esc + '[^₱]*₱[\\d,]+\\.\\d\\d9 ').test(prodTxt), 'that product now has 9 in stock (the owner\'s count)', name1 + ' | ' + prodTxt.slice(prodTxt.indexOf(name1), prodTxt.indexOf(name1) + 160));
  }
  T(errs.length === 0, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
