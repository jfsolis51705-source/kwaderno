// 📒 Notebook Scan (owner, 2026-12-24: "add notebook scanner it will use claude ai to scan the photo of notebook to read messy hand written …
// bring back to the phone app make it fast 15 seconds"; "kelson ai teach … to read messy hand writing"): Scanner → Notebook Scan → photo →
// KELSON's reading server (kind "notebook") or the claude.ai reader → text to check, edit and copy, with the time it took. Confirming the
// text teaches the phone's handwriting memory (letter shapes only). Online reading off or refused → a clear message, nothing sent.
// Run with the offline reader copied in (./ocr, ./cdn/npm) for the teaching part.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.', NOTE = path.join(DIR, 'nb-note.png');
  const pg = await b.newPage({ viewport: { width: 900, height: 420 } });
  await pg.setContent('<body style="font:44px Arial;margin:40px;color:#111;line-height:1.6">Utang 5 pcs<br>Sabon order 12</body>'); await pg.screenshot({ path: NOTE }); await pg.close();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-learn', 'off');
    window.__OCR_CDN = location.origin + '/cdn/npm'; window.__OCR_TIMEOUT = 180000; window.__nbCalls = [];
    // the phone app's bridge to KELSON's reading server (shim.js): notebook() answers after 1.2 s
    window.kwReadServer = { status: () => 'ready', check: async () => true, gemma: () => false, gemmaReady: async () => false,
      notebook: async (prompt, img) => { window.__nbCalls.push({ prompt, type: img?.type, size: img?.size }); await new Promise((r) => setTimeout(r, 1200)); return { text: 'Utang 5 pcs\nSabon order 12', by: 'claude' }; } }; });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(15000);
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scNotebook');
  T(/Notebook Scan/.test(await p.locator('#scNotebook').innerText()) && await p.locator('#scText').count() === 1 && await p.locator('#scShelf').count() === 1, 'Scanner has 📒 Notebook Scan beside Shelf, Receipt, Bills and Text Scan');
  let [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#scNotebook')]); if (fc) await fc.setFiles(NOTE);
  await p.waitForTimeout(400);
  if (await p.locator('#scanAiYes').count()) { T(true, 'one-time notice before the first online read'); await p.click('#scanAiYes'); }
  await p.waitForSelector('#nbReading', { timeout: 5000 }).catch(() => {});
  T(await p.locator('#nbSecs').count() === 1, 'while reading it shows the photo and a seconds counter');
  await p.waitForSelector('#nbText', { timeout: 20000 });
  const by = await p.locator('#nbBy').innerText().catch(() => ''), txt = await p.inputValue('#nbText'), calls = await p.evaluate(() => window.__nbCalls);
  T(/Utang 5 pcs\nSabon order 12/.test(txt), 'the text comes back to the phone, line by line', txt);
  T(/KELSON AI \(online\) · \d+\.\d s/.test(by), 'it shows who read it and how many seconds it took (no vendor name)', by);
  T(calls.length === 1 && /notebook/.test(calls[0].prompt) && calls[0].type === 'image/jpeg', 'one photo went to the reading server as a shrunk JPEG', JSON.stringify(calls));
  T(!/Claude|Anthropic|Gemma/.test(await p.locator('.view').innerText()), 'the store screen names no AI vendor');
  T(await p.locator('#nbVerdict .vOk').count() === 1 && await p.locator('#nbCopy').count() === 1, '✅ / ❌ / ✏️ and Copy are there');
  await p.fill('#nbText', 'Utang 5 pcs\nSabon order 12'); const n0 = await p.evaluate(() => (JSON.parse(localStorage.getItem('kw-penmem') || '{"s":[]}').s || []).length);
  await p.click('#nbTeach'); await p.waitForSelector('#nbTaught', { timeout: 200000 }).catch(() => {});
  const taught = await p.locator('#nbTaught').innerText().catch(() => ''), n1 = await p.evaluate(() => (JSON.parse(localStorage.getItem('kw-penmem') || '{"s":[]}').s || []).length);
  T(/learned \d+ letters/.test(taught) && n1 > n0, `confirming teaches the phone's handwriting memory (${n0} → ${n1} letter shapes)`, taught);
  const labels = await p.evaluate(() => (JSON.parse(localStorage.getItem('kw-penmem') || '{"s":[]}').s || []).map((x) => x[0]).join(''));
  T(/U/.test(labels) && /12/.test(labels) && !/[^A-Za-z0-9]/.test(labels), 'the shapes are labelled with the confirmed letters only', labels);
  const score = await p.evaluate(() => JSON.parse(localStorage.getItem('kw-hwscore') || '[]'));
  T(score.length === 1 && score[0].acc >= 0 && score[0].acc <= 100 && /offline reading of this page: \d+% right/.test(taught), `the phone scores its own offline reading of the page before learning it (${score[0]?.acc}%)`, taught);
  // 📒 → store formats, offline: Stock in, POS sale, Bill, Report (nothing sent; the owner checks each screen)
  const prods = await p.evaluate(() => [...window.__store.entries()].filter(([k, v]) => /^products\/[^/]+$/.test(k) && !v.archived && !v.menu && v.name && v.name.length > 3).slice(0, 2).map(([k, v]) => ({ id: k.split('/')[1], name: v.name })));
  const note = `${prods[0].name} 3 x 15\n${prods[1].name} 2 @ 22.50\nKuryente bayad = 1250`;
  await p.fill('#nbText', note); await p.locator('#nbText').dispatchEvent('input'); await p.waitForTimeout(700);
  const calls0 = await p.evaluate(() => window.__nbCalls.length);
  const parsed = await p.evaluate((t) => window.__kwNbParse ? window.__kwNbParse(t) : null, note);
  T(parsed && parsed.length === 3 && parsed[0].qty === 3 && parsed[0].price === 15 && parsed[0].pid === prods[0].id && parsed[1].qty === 2 && parsed[1].price === 22.5 && parsed[1].pid === prods[1].id && parsed[2].amount === 1250, 'the text is split into name, quantity, price and amount and matched to the store\'s products', JSON.stringify(parsed));
  T(await p.locator('#nbFormats').count() === 1 && /3 line\(s\) with numbers, 2 matched/.test(await p.locator('#nbFound').innerText().catch(() => '')), '"Use this text as…" shows Stock in, POS sale, Bill, Report with what matched', await p.locator('#nbFound').innerText().catch(() => ''));
  const sent = await p.evaluate((n) => window.__kwNbParse(`Sold three ${n[0]} at 30 each. Dumating ang 12 ${n[1]} tig-25\nBayad kuryente 1,250\nUtang ni Ana 2 ${n[0]}`), prods.map((x) => x.name));
  T(sent.length === 4 && sent[0].kind === 'sale' && sent[0].qty === 3 && sent[0].price === 30 && sent[0].pid === prods[0].id && sent[1].kind === 'stock' && sent[1].qty === 12 && sent[1].price === 25 && sent[1].pid === prods[1].id
    && sent[2].kind === 'bill' && sent[2].amount === 1250 && !sent[2].pid && sent[3].kind === 'credit' && sent[3].qty === 2, 'sentences too: each becomes a sale, stock in, bill or credit with its count and price', JSON.stringify(sent));
  await p.click('#nbToReport'); await p.waitForSelector('#nbReport');
  const rep = await p.locator('#nbReport').innerText();
  T(rep.includes(prods[0].name) && /\| 3 \|/.test(rep) && /Total:/.test(rep) && await p.locator('#nbRepCsv').count() === 1, 'Report: a text report with a total, Copy and CSV', rep);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.click('#nbToPos'); await p.waitForTimeout(800);
  const cart = await p.evaluate(() => window.__kwCart ? window.__kwCart() : null);
  T(cart && cart.some((l) => l.productId === prods[0].id && l.qty === '3') && cart.some((l) => l.productId === prods[1].id && l.qty === '2') && /#sell|pos/i.test(await p.evaluate(() => location.hash + document.querySelector('.view')?.className)), 'POS sale: matched products go into the sale for the owner to charge', JSON.stringify(cart));
  await p.evaluate(() => { location.hash = '#home-notebook'; }); await p.waitForSelector('#nbPick', { timeout: 8000 }).catch(() => {});
  T(await p.evaluate(() => window.__nbCalls.length) === calls0, 'converting sends nothing: Claude never sees the store\'s data');
  // online reading switched off: nothing sent, a clear message
  await p.evaluate(() => { localStorage.setItem('kw-scanai', 'off'); window.__nbCalls = []; });
  await p.click('#nbPick').catch(() => {}); [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#nbPick')]); if (fc) await fc.setFiles(NOTE);
  await p.waitForSelector('#nbErr', { timeout: 8000 }).catch(() => {});
  T(/Online reading is off/.test(await p.locator('#nbErr').innerText().catch(() => '')) && (await p.evaluate(() => window.__nbCalls.length)) === 0, 'with online reading off nothing is sent and it says so');
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
