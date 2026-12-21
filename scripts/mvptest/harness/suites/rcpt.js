const { chromium } = require('playwright'); const { execFileSync } = require('child_process'); const fs = require('fs');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { window.__OCR_CDN = 'http://localhost:8765/cdn/npm'; try { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-scanai', 'off'); } catch {} }); // the phone reader alone (KELSON AI study mode is tested in scanai.js)
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(15000);
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForSelector('#aiQ');
  const prods = await p.evaluate(() => [...window.__store.entries()].filter(([k]) => /^products\/[^/]+$/.test(k)).map(([k, v]) => ({ id: k.split('/')[1], name: v.name })));
  const pick = [prods[3], prods[11], prods[20]];
  const nm = (n) => n.toUpperCase().slice(0, 26);
  const lines = ['SUPER8 WHOLESALE MART', 'SI No: 004512    11/28/2026', '', `${nm(pick[0].name)}  24 x 18.50   444.00`, nm(pick[1].name), '     2 @ 45.00          90.00', `12 ${nm(pick[2].name)}  30.00  360.00`, '', 'SUBTOTAL               894.00', 'TOTAL                  894.00', 'CASH                  1000.00', 'CHANGE                 106.00'];
  fs.writeFileSync('rcpt.txt', lines.join('\n'));
  execFileSync('python3', ['-c', `
from PIL import Image, ImageDraw, ImageFont
L=open('rcpt.txt').read().split('\\n'); f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf',26)
im=Image.new('RGB',(900,60+len(L)*44),'white'); d=ImageDraw.Draw(im)
for i,l in enumerate(L): d.text((30,30+i*44),l,font=f,fill='black')
im.save('rcpt.png')`]);
  console.log(lines.join('\n'));
  await p.evaluate(() => { location.hash = 'products-stockin'; }); await p.waitForTimeout(800);
  console.log('buttons:', (await p.locator('button:visible').allTextContents()).slice(0, 12).join(' | ')); const btn = p.locator('button:visible', { hasText: /receipt|resibo/i }).first();
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), btn.click()]); await fc.setFiles('rcpt.png');
  await p.waitForFunction(() => !/Reading the receipt/.test(document.body.innerText), null, { timeout: 120000 }); await p.waitForTimeout(500);
  const banner = await p.locator('.banner').first().innerText().catch(() => '');
  T(/offline, no AI/.test(banner), 'read on the phone, offline, no AI', banner);
  const body = await p.locator('.view').first().innerText();
  const got = pick.filter((x) => body.includes(x.name)).length;
  T(got === 3, `all 3 receipt products matched (${got}/3)`, body.slice(0, 600));
  const lines2 = await p.evaluate(() => [...document.querySelectorAll('.view input')].map((i) => i.value));
  T(lines2.includes('24') && lines2.includes('18.50'), 'quantity 24 and unit cost 18.50 read', lines2.join(','));
  T(lines2.includes('2') && lines2.includes('45.00'), 'name line + numbers line joined (2 @ 45.00)', lines2.join(','));
  T(lines2.includes('12') && lines2.includes('30.00'), 'leading quantity 12 at 30.00', lines2.join(','));
  T(!/SUBTOTAL|CHANGE/.test(body.replace(/Subtotal/g, '')), 'totals, cash and change skipped');
  await p.screenshot({ path: 'rcpt-shot.png' });
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); })();
