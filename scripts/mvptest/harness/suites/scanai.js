// No Claude for store accounts (owner, 2026-12-24: "Remove Claude ai to all KELSON account"): in the claude.ai preview the receipt,
// bill, notebook and text scans never ask Claude; the phone reads them offline first.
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
  await p.evaluate(() => { window.__asked = []; window.__sample = Object.assign(async () => { window.__asked.push('text'); return { text: '' }; }, { json: async () => { window.__asked.push('json'); return {}; } }); });
  await p.evaluate(() => { location.hash = 'products-stockin'; }); await p.waitForTimeout(800);
  const btn = p.locator('button:visible', { hasText: /receipt|resibo/i }).first(); const t0 = Date.now();
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), btn.click()]); await fc.setFiles('rcpt-ai.png');
  await p.waitForFunction(() => !/Reading|Binabasa/.test(document.getElementById('siRead')?.innerText || ''), null, { timeout: 200000 });
  const body = await p.locator('.view').first().innerText();
  T(await p.evaluate(() => window.__asked.length) === 0 && !(await p.locator('#scanAiYes').count()), 'receipt: Claude is never asked, no online notice');
  T(pick.filter((x) => body.includes(x.name)).length >= 2, `receipt: read on the phone, products on the stock-in (${((Date.now() - t0) / 1000).toFixed(1)} s)`, body.slice(0, 400));
  await p.evaluate(() => { location.hash = '#home-notebook'; }); await p.waitForTimeout(700);
  const [fn] = await Promise.all([p.waitForEvent('filechooser'), p.click('#nbPick')]); await fn.setFiles('rcpt-ai.png');
  await p.waitForFunction(() => /KELSON app/.test(document.querySelector('.view')?.innerText || ''), null, { timeout: 20000 }).catch(() => {});
  T(/Notebooks are read in the KELSON app/.test(await p.locator('.view').first().innerText()) && await p.evaluate(() => window.__asked.length) === 0, 'notebook: not sent to Claude, points to the KELSON app and Text Scan', (await p.locator('.view').first().innerText()).slice(0, 300));
  // KELSON app (window.kwReadServer = KELSON's Gemma 4 server): the phone's reading has no total to check, so it is read again online
  await p.evaluate((pk) => { window.kwReadServer = { status: () => 'ready', check: async () => true }; localStorage.setItem('kw-scanai-ok', '1'); window.__asked = [];
    window.__sample = Object.assign(async () => ({ text: '' }), { json: async (pr) => { window.__asked.push(pr.slice(0, 40));
      return { supplier: 'MART', lines: [{ description: pk[0].name, qty: 24, unitCost: 18.5, productId: pk[0].id, sure: true }, { description: pk[1].name, qty: 2, unitCost: 45, productId: pk[1].id, sure: true }] }; } }); }, pick);
  await p.evaluate(() => { location.hash = 'products'; }); await p.waitForTimeout(300); await p.evaluate(() => { location.hash = 'products-stockin'; }); await p.waitForTimeout(800);
  const [fc2] = await Promise.all([p.waitForEvent('filechooser'), p.locator('button:visible', { hasText: /receipt|resibo/i }).first().click()]); await fc2.setFiles('rcpt-ai.png');
  await p.waitForTimeout(500); await p.waitForFunction(() => !/Reading|Binabasa|checking/.test(document.getElementById('siRead')?.innerText || ''), null, { timeout: 200000 });
  const b2 = await p.locator('.view').first().innerText();
  T(await p.evaluate(() => window.__asked.length) === 1 && /KELSON AI/.test(b2) && b2.includes(pick[0].name), 'KELSON app: unsure phone reading → read again online by KELSON\'s reader (once)', b2.slice(0, 300));
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0); })();
