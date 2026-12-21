// Front camera for the scanner (owner, 2026-12-21: "front camera barcode / QR scanner working without opening camera on screen";
// "will it read the QR code reversed?"). 🔄 switches back ↔ front (kw-scanface). Owner's phone, 2026-12-21 ("Front camera not working"):
// the front camera now shows its picture (mirrored like a selfie) so the code can be aimed; the back camera still reads hidden.
// The front camera's own picture isn't mirrored (only a preview is), but some phones send it mirrored, so the scanner also reads every
// other look flipped. Here the fake camera shows a MIRRORED code: CAM=<file.y4m> (made with ffmpeg hflip), CODE=<digits it carries>.
// SHOT=<png> saves two pictures: the scanner as it works (camera hidden, -hidden.png) and with the camera shown.
const { chromium } = require('playwright');
(async () => { let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const CAM = process.env.CAM, CODE = process.env.CODE || '';
  if (!CAM) { console.log('SKIP set CAM=<mirrored code .y4m> and CODE'); process.exit(0); }
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + CAM] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.SHOT ? 2 : 1, permissions: ['camera'] });
  await ctx.addInitScript(() => { sessionStorage.setItem('kw-device-test', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-storelock', '0'); localStorage.setItem('kw-scanface', 'user'); window.__OCR_CDN = 'http://localhost:8765/cdn/npm'; delete window.BarcodeDetector;
    window.__faces = []; const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
    md.getUserMedia = (c) => { const f = c?.video?.facingMode; window.__faces.push(f?.exact || f?.ideal || f || ''); return gum(c); }; });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(20000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#sell'); await d.waitForTimeout(5000);
  if (await d.locator('#lockPin').count()) { await d.keyboard.press('Escape'); }
  await d.evaluate(() => document.querySelector('.nav-scan')?.click()); await d.waitForSelector('#liveScan');
  T(await d.evaluate(() => window.__faces[0] === 'user'), 'the scanner opens the FRONT camera (kw-scanface = user)', await d.evaluate(() => JSON.stringify(window.__faces)));
  T(/front camera/i.test(await d.locator('#liveScan .bs-last').innerText()), '…and says to hold the code up to the front camera');
  T(await d.locator('#liveScan .bs-cam').evaluate((e) => e.classList.contains('on') && e.classList.contains('front')), 'the front camera shows its picture (mirrored like a selfie) so the code can be aimed');
  T(!(await d.locator('#liveScan').evaluate((e) => e.classList.contains('lit'))), 'the camera starting up is not taken for a dark room');
  await d.waitForFunction((c) => [...document.querySelectorAll('#liveScan .bs-row small')].some((x) => x.textContent.includes(c)), CODE, { timeout: 30000 }).catch(() => {});
  const rows = await d.locator('#liveScan .bs-rows').innerText();
  T(rows.includes(CODE), `a MIRRORED code is read the right way: ${CODE}`, rows);
  if (process.env.SHOT) await d.screenshot({ path: process.env.SHOT });
  await d.locator('#liveScan').getByRole('button', { name: /Hide camera/ }).click(); await d.waitForTimeout(500);
  T(!(await d.locator('#liveScan .bs-cam').evaluate((e) => e.classList.contains('on'))), '🙈 Hide camera still hides it');
  await d.locator('#bsFlip').click(); await d.waitForTimeout(1200);
  T(await d.evaluate(() => window.__faces.at(-1) === 'environment' && localStorage.getItem('kw-scanface') === 'environment'), '🔄 switches to the back camera and remembers it');
  T(!(await d.locator('#liveScan .bs-cam').evaluate((e) => e.classList.contains('on'))), '…and the back camera reads hidden, as before');
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
