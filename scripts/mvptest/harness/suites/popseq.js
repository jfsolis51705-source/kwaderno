const { chromium } = require('playwright');
(async () => { const S = process.argv[2]; const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${S}/fx/cam-blink.mjpeg`] });
  const d = await (await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] })).newPage(); await d.goto('http://localhost:8766/');
  await d.waitForSelector('#pop:not([hidden])', { timeout: 20000 }); const t0 = Date.now();
  for (const ms of [60, 250, 500]) { while (Date.now() - t0 < ms) await d.waitForTimeout(10); console.log(ms, await d.evaluate(() => { const c = document.querySelector('.pop-core'); const cs = getComputedStyle(c); return [cs.opacity, cs.transform.slice(0, 30), cs.animationName, document.getElementById('pop').className]; })); await d.screenshot({ path: `${S}/pop-${ms}.png` }); }
  await b.close(); })();
