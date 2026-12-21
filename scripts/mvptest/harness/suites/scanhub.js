// Scanner (Home tile): Receipt Scan, Bills Scan and Text Scan read with KELSON AI on the phone (Gemma 4 in the Android app,
// faked here through the real bridge), and nothing is saved before the owner checks it. Also: the helper chat gives KELSON AI
// the store's exact facts and offers "Ask KELSON AI" on any answer.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.', IMG = path.join(DIR, 'fake-receipt.png');
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai', 'off'); window.__aiAsked = [];
    const answer = (image, user) => !image ? 'MOCK-AI: restock your low items first.'
      : /supplier receipt/.test(user) ? JSON.stringify({ supplier: 'Test Wholesale', ref: 'INV-77', lines: [{ description: '555 Tuna Adobo 155g', qty: 12, unitCost: 25.5 }, { description: 'Mystery Snack XL', qty: 3, unitCost: 10 }] })
      : /bill for a small store/.test(user) ? '```json\n{"biller": "City Power Co", "amount": 1234.5, "due": "2026-12-28", "category": "power"}\n```'
      : 'Hello page\nsecond line';
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready', size: 3398849280, got: 0, total: 3398849280, ramGB: 8, err: '' }),
      generate: (id, image, system, user) => { window.__aiAsked.push({ image: !!image, system, user }); setTimeout(() => window.__kwAIev('done', id, answer(image, user)), 50); return 'queued'; },
      stop() {}, download: () => 'started', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  const tiles = await p.$$eval('.app', (a) => a.map((x) => x.innerText.trim()));
  T(tiles.includes('Scanner') && !tiles.some((t) => /Logbook photo/.test(t)), 'Home has one Scanner tile (no Logbook photo tile)', tiles.join('|'));
  const hub = async () => { await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1200); await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scReceipt'); };
  const shoot = async (sel) => { const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click(sel)]); if (fc) await fc.setFiles(IMG); return !!fc; };
  await hub();
  T(await p.isVisible('#scReceipt') && await p.isVisible('#scBill') && await p.isVisible('#scText'), 'Scanner shows Receipt Scan, Bills Scan and Text Scan');
  T(await p.locator('#scLogbook').count() === 0 && !/kwaderno|logbook/i.test(await p.textContent('.view')), 'Scanner: no logbook reader anywhere');
  T(/Receipt Scan/.test(await p.innerText('#scReceipt')) && /Bills Scan/.test(await p.innerText('#scBill')) && /Text Scan/.test(await p.innerText('#scText')), 'the three are named as asked');
  // Bills Scan → the bill form, filled, to check
  T(await shoot('#scBill'), 'Bills Scan opens the camera');
  await p.waitForSelector('#bName', { timeout: 20000 }).catch(() => {});
  T(await p.inputValue('#bName').catch(() => '') === 'City Power Co', 'bill: name read', await p.inputValue('#bName').catch(() => 'no form'));
  T(await p.inputValue('#bAmt').catch(() => '') === '1234.50', 'bill: amount read', await p.inputValue('#bAmt').catch(() => ''));
  T(await p.inputValue('#bDue').catch(() => '') === '2026-12-28', 'bill: due date read', await p.inputValue('#bDue').catch(() => ''));
  T(await p.inputValue('#bCat').catch(() => '') === 'power', 'bill: category read');
  T(/KELSON AI on this phone \(offline\)/.test(await p.textContent('#bScanNote').catch(() => '')), 'bill: says KELSON AI on the phone read it, check before saving');
  await p.locator('#dlg button.primary', { hasText: 'Add bill' }).click(); await p.waitForTimeout(1200);
  T(/City Power Co/.test(await p.textContent('.view')), 'bill saved only after Add bill, shown in Bills');
  // Receipt Scan → stock-in lines to check
  await hub(); T(await shoot('#scReceipt'), 'Receipt Scan opens the camera');
  await p.waitForFunction(() => /Read by KELSON AI on this phone/.test(document.querySelector('.view')?.textContent || ''), null, { timeout: 20000 }).catch(() => {});
  const v = await p.textContent('.view');
  T(/Read by KELSON AI on this phone \(offline\): 2 line\(s\), 1 matched/.test(v), 'receipt: read by KELSON AI on the phone, 1 matched + 1 to decide', v.slice(0, 400));
  T(/Mystery Snack XL/.test(v), 'receipt: the unknown line waits for the owner\'s decision');
  T(await p.evaluate(() => window.__aiAsked.some((a) => a.image && /supplier receipt/.test(a.user))), 'receipt: the photo went to KELSON AI on the phone');
  // Text Scan → the text
  await hub(); T(await shoot('#scText'), 'Text Scan opens the camera');
  await p.waitForSelector('#tsFull', { timeout: 20000 }).catch(() => {});
  T((await p.inputValue('#tsFull').catch(() => '')).trim() === 'Hello page\nsecond line', 'text: read by KELSON AI on the phone', await p.inputValue('#tsFull').catch(() => ''));
  // Chat: "Ask KELSON AI" on a known answer, with store facts
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(1500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(1500);
  await p.fill('#zIn', 'sales today'); await p.press('#zIn', 'Enter'); await p.waitForTimeout(2500);
  const chip = p.locator('#zChat .zchip', { hasText: 'More detailed answer' });
  T(await chip.count() === 1, 'chat: "More detailed answer" offered on a known answer');
  const n0 = await p.evaluate(() => window.__aiAsked.length);
  if (await chip.count()) { await chip.click(); await p.waitForFunction(() => /MOCK-AI/.test(document.querySelector('#zChat')?.textContent || ''), null, { timeout: 15000 }).catch(() => {}); }
  const asked = await p.evaluate((n) => window.__aiAsked.slice(n), n0);
  T(asked.length === 1 && /STORE FACTS:/.test(asked[0].user) && /Today \(/.test(asked[0].user), 'chat: KELSON AI gets the store facts', asked[0]?.user?.slice(0, 200));
  T(asked.length === 1 && /RECENT CHAT:/.test(asked[0].user) && /QUESTION: sales today/.test(asked[0].user), 'chat: KELSON AI gets the recent chat and the question');
  T(asked.length === 1 && !/never state sales/.test(asked[0].system) && /STORE FACTS are exact/.test(asked[0].system), 'chat: told to use only the exact facts');
  T(/MOCK-AI/.test(await p.textContent('#zChat')), 'chat: KELSON AI answer shown');
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
