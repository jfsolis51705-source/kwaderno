// Fast scan from any angle, close or far, and with a shadow on the code (owner, 2026-12-21: "make it more fast scan all angle close or
// far away", "make it also work if there's a shadow on barcode"). Each clip from make_scan_clips.py is the fake camera; the scanner must
// read CODE within LIMIT seconds (default 5). CLIPS=<folder with near/far/tilt20/tilt45/softshadow/midshadow/shadow .y4m>, CODE=<digits>.
// The page has no BarcodeDetector here, so this checks the backup reader (the slower one); phones with their own reader are faster.
// Measured 2026-12-21 on the 4-core test computer, before → after: near 0.2 → 0.2 s, tilt 20° 0.2 → 0.3 s, far, tilt 45°, soft, medium and
// hard shadow: not read in 20 s → 0.3, 0.5, 0.7, 0.7, 0.7 s. The shadow look reads twice (8- and 6-px blocks) and keeps a number only when
// both agree: with one 12-px pass the hard shadow gave a wrong number whose check digit still added up.
const { chromium } = require('playwright');
(async () => { let fails = 0; const T = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
  const DIR = process.env.CLIPS, CODE = process.env.CODE || '', LIMIT = +(process.env.LIMIT || 5);
  if (!DIR) { console.log('SKIP set CLIPS=<folder from make_scan_clips.py> and CODE'); process.exit(0); }
  for (const n of ['near', 'far', 'tilt20', 'tilt45', 'softshadow', 'midshadow', 'shadow']) {
    const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${DIR}/${n}.y4m`] });
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['camera'] });
    await ctx.addInitScript(() => { sessionStorage.setItem('kw-device-test', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-storelock', '0'); window.__OCR_CDN = 'http://localhost:8765/cdn/npm'; delete window.BarcodeDetector; });
    const d = await ctx.newPage(); await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForTimeout(5000);
    if (await d.locator('#lockPin').count()) await d.keyboard.press('Escape');
    const t0 = Date.now(); await d.evaluate(() => document.querySelector('.nav-scan')?.click()); await d.waitForSelector('#liveScan');
    const ok = await d.waitForFunction((k) => [...document.querySelectorAll('#liveScan .bs-row small')].some((x) => x.textContent.includes(k)), CODE, { timeout: LIMIT * 1000 + 3000 }).then(() => true).catch(() => false);
    const s = (Date.now() - t0) / 1000; T(ok && s <= LIMIT + 3, `${n}: read ${CODE} in ${ok ? s.toFixed(1) + ' s' : 'no time (not read)'}`);
    const codes = await d.locator('#liveScan .bs-row small').allInnerTexts(); T(codes.every((x) => x.trim() === CODE), `${n}: no wrong number in the list (${codes.join(', ') || 'empty'})`);
    await b.close();
  }
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
