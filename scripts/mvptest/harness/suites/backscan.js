// Back scanner on a phone (owner, 2026-12-21: "You broke my back scanner … no flash light and sound of barcode scanner").
// Owner, 2026-12-21: "remove the front camera idea": the scanner uses the BACK camera only (an old front choice is ignored); the
// flashlight turns on by itself when the camera has one (💡 Light on/off, kw-scanlight); every read beeps (sound unlocked by the tap that opened the scanner) and flashes.
// The fake camera has no flashlight, so the page's track is given one here and every torch request is recorded.
// CAM=<plain code .y4m> (made with ffmpeg), CODE=<digits it carries>.
const { chromium } = require('playwright');
(async () => { let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const CAM = process.env.CAM, CODE = process.env.CODE || '';
  if (!CAM) { console.log('SKIP set CAM=<code .y4m> and CODE'); process.exit(0); }
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + CAM, '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ['camera'] });
  await ctx.addInitScript(() => { sessionStorage.setItem('kw-device-test', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-storelock', '0'); localStorage.setItem('kw-scanface', 'user'); window.__OCR_CDN = 'http://localhost:8765/cdn/npm'; delete window.BarcodeDetector;
    window.__faces = []; window.__torch = []; window.__beeps = 0; const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
    md.getUserMedia = async (c) => { const f = c?.video?.facingMode; window.__faces.push(f?.exact || f?.ideal || f || ''); const s = await gum(c);
      const tr = s.getVideoTracks()[0], cap = tr.getCapabilities.bind(tr), ap = tr.applyConstraints.bind(tr);
      tr.getCapabilities = () => ({ ...cap(), torch: true }); tr.applyConstraints = (k) => { const t = k?.advanced?.[0]?.torch; if (t !== undefined) { window.__torch.push(t); return Promise.resolve(); } return ap(k); }; return s; };
    const AC = window.AudioContext; window.AudioContext = function () { const a = new AC(); const o = a.createOscillator.bind(a); a.createOscillator = () => { window.__beeps++; return o(); }; return a; }; });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(20000);
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForTimeout(5000);
  if (await d.locator('#lockPin').count()) await d.keyboard.press('Escape');
  await d.evaluate(() => document.querySelector('.nav-scan')?.click()); await d.waitForSelector('#liveScan'); await d.waitForTimeout(2500);
  T(await d.evaluate(() => window.__faces[0] === 'environment'), 'the scanner opens the BACK camera (an old front choice is ignored)', await d.evaluate(() => JSON.stringify(window.__faces)));
  T(!(await d.locator('#bsFlip').count()), 'no front camera button');
  T(await d.evaluate(() => window.__torch[0] === true), 'the flashlight turns on by itself', await d.evaluate(() => JSON.stringify(window.__torch)));
  T(await d.locator('#bsLight').isVisible() && /Light off/.test(await d.locator('#bsLight').innerText()), '💡 Light off button shows');
  await d.waitForFunction((k) => [...document.querySelectorAll('#liveScan .bs-row small')].some((x) => x.textContent.includes(k)), CODE, { timeout: 30000 }).catch(() => {});
  T((await d.locator('#liveScan .bs-rows').innerText()).includes(CODE), `the back camera reads the code: ${CODE}`);
  T(await d.evaluate(() => window.__beeps > 0), 'the read beeps', await d.evaluate(() => window.__beeps));
  T(await d.evaluate(() => window.__torch.length >= 3 && window.__torch[1] === false), 'the read flashes the light (off, then on again)', await d.evaluate(() => JSON.stringify(window.__torch)));
  await d.locator('#bsLight').click(); await d.waitForTimeout(300);
  T(await d.evaluate(() => window.__torch.at(-1) === false && localStorage.getItem('kw-scanlight') === 'off'), '💡 turns the light off and remembers it');
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
