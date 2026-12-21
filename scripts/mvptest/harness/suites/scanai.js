// KELSON AI scan study: KELSON AI reads the receipt first (after a one-time notice), the phone's reader runs beside it,
// the person confirms, and a private study note keeps both readings, the score of each and KELSON AI's reading ideas.
const { chromium } = require('playwright'); const { execFileSync } = require('child_process'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { window.__OCR_CDN = 'http://localhost:8765/cdn/npm'; try { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); } catch {} });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(15000);
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForSelector('#aiQ');
  const prods = await p.evaluate(() => [...window.__store.entries()].filter(([k]) => /^products\/[^/]+$/.test(k)).map(([k, v]) => ({ id: k.split('/')[1], name: v.name })));
  const pick = [prods[3], prods[11], prods[20]]; const nm = (n) => n.toUpperCase().slice(0, 26);
  fs.writeFileSync('rcpt-ai.txt', ['MART', `${nm(pick[0].name)}  24 x 18.50   444.00`, `${nm(pick[1].name)}  2 x 45.00  90.00`, `12 ${nm(pick[2].name)}  30.00  360.00`].join('\n'));
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
L=open('rcpt-ai.txt').read().split('\\n'); f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',26)
im=Image.new('RGB',(900,60+len(L)*44),'white'); d=ImageDraw.Draw(im)
for i,l in enumerate(L): d.text((30,30+i*44),l,font=f,fill='black')
im.save('rcpt-ai.png')`]);
  // KELSON AI stand-in: answers the receipt prompt with 3 lines (one unsure) and reading ideas; records what it was asked
  await p.evaluate((pk) => { window.__asked = []; window.__sample = Object.assign(async () => ({ text: '' }), { json: async (pr, o) => { window.__asked.push({ pr, images: (o?.images || []).length });
    if (/supplier receipt/.test(pr)) return { supplier: 'MART', ref: null, lines: [{ description: pk[0].name, qty: 24, unitCost: 18.5, productId: pk[0].id, sure: true }, { description: pk[1].name, qty: 2, unitCost: 45, productId: pk[1].id, sure: false }, { description: pk[2].name, qty: 12, unitCost: 30, productId: pk[2].id, sure: true }],
      ideas: ['Quantities come before the x and the unit price after it', 'The last number on a line is the line total, skip it'] };
    return {}; } }); }, pick);
  await p.evaluate(() => { location.hash = 'products-stockin'; }); await p.waitForTimeout(800);
  const btn = p.locator('button:visible', { hasText: /receipt|resibo/i }).first();
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), btn.click()]); await fc.setFiles('rcpt-ai.png');
  await p.waitForSelector('#scanAiYes'); T(/sent online to KELSON AI/.test(await p.locator('#dlg').innerText()) && !/Claude/.test(await p.locator('#dlg').innerText()), 'one-time notice says the photo goes online to KELSON AI (no vendor name)');
  await p.click('#scanAiYes');
  await p.waitForFunction(() => /Read by KELSON AI/.test(document.body.innerText), null, { timeout: 30000 });
  const asked = await p.evaluate(() => window.__asked.at(-1));
  T(asked.images === 1 && /Never invent/.test(asked.pr) && /"ideas"/.test(asked.pr), 'KELSON AI gets the photo with the no-guessing rules and is asked for ideas', JSON.stringify(asked).slice(0, 200));
  const body = await p.locator('.view').first().innerText();
  T(pick.every((x) => body.includes(x.name)), 'all 3 products on the stock-in', body.slice(0, 400));
  T(/1 unsure \(check them\)/.test(body), 'the unsure line is pointed out to the person', body.slice(0, 400));
  const vals = await p.evaluate(() => [...document.querySelectorAll('.view input')].map((i) => i.value)); T(vals.includes('24') && vals.includes('18.50'), 'quantity and unit cost filled in', vals.join(','));
  // the phone reader runs beside it; the study note is saved without the photo
  await p.waitForFunction(() => { const d = [...window.__store.entries()].find(([k]) => /store\/scanstudy$/.test(k)); return d && d[1].entries?.length; }, null, { timeout: 150000 });
  const st = await p.evaluate(() => [...window.__store.entries()].find(([k]) => /store\/scanstudy$/.test(k))[1].entries[0]);
  T(st.ai.length === 3 && Array.isArray(st.off) && st.ideas.length === 2 && !JSON.stringify(st).includes('data:image'), 'study note: both readings + ideas, no photo', JSON.stringify(st).slice(0, 300));
  await p.locator('button:visible', { hasText: 'Confirm stock-in' }).first().click(); await p.waitForTimeout(1500);
  const st2 = await p.evaluate(() => [...window.__store.entries()].find(([k]) => /store\/scanstudy$/.test(k))[1].entries[0]);
  T(st2.aiScore === 100 && typeof st2.offScore === 'number', `after the person confirms: KELSON AI ${st2.aiScore}% right, phone reader ${st2.offScore}%`, JSON.stringify(st2).slice(0, 300));
  // Settings shows the study; turning it off sends the next receipt to the phone reader only
  await p.goto('http://localhost:8765/phone-test.html#home-settings'); await p.waitForSelector('#scanStudyStats');
  const card = await p.locator('#scanStudyCard').innerText();
  T(/1 scans · 1 checked by you · KELSON AI right: 100%/.test(card) && /Quantities come before the x/.test(card), 'Settings: scores and KELSON AI\'s reading ideas', card);
  await p.uncheck('#scanAiOn'); await p.waitForTimeout(300);
  await p.evaluate(() => { location.hash = 'products-stockin'; }); await p.waitForTimeout(800); const n0 = await p.evaluate(() => window.__asked.length);
  const [fc2] = await Promise.all([p.waitForEvent('filechooser'), p.locator('button:visible', { hasText: /receipt|resibo/i }).first().click()]); await fc2.setFiles('rcpt-ai.png');
  await p.waitForFunction(() => !/Reading the receipt/.test(document.body.innerText), null, { timeout: 120000 }); await p.waitForTimeout(500);
  T(await p.evaluate(() => window.__asked.length) === n0, 'switched off: nothing is sent to KELSON AI (the phone reads it alone)');
  // notes and notebooks (Text Scan) are never sent online, even with KELSON AI reading switched on
  await p.check('#scanAiOn').catch(() => {}); await p.evaluate(() => { localStorage.setItem('kw-scanai', 'on'); localStorage.setItem('kw-scanai-ok', '1'); }); const n1 = await p.evaluate(() => window.__asked.length);
  await p.evaluate(() => { location.hash = 'home'; }); await p.waitForTimeout(800); await p.locator('.app', { hasText: 'Scanner' }).click(); await p.waitForSelector('#scText');
  const [fc3] = await Promise.all([p.waitForEvent('filechooser'), p.click('#scText')]); await fc3.setFiles('rcpt-ai.png');
  await p.waitForSelector('#tsFull', { timeout: 150000 }).catch(() => {});
  T(await p.evaluate(() => window.__asked.length) === n1 && /Read by the phone/.test(await p.locator('.view').first().innerText()), 'Text Scan: nothing sent online, the phone reads it');
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0); })();
