// Kitchen screen in full screen (owner, 2026-12-15: "hide this so that we have full screen; use the built-in back of the tablet or
// phone"): no top bar and no bottom menu; the device's Back button (browser back) brings them back and stays on the Kitchen.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  for (const [nm, dev] of [['phone', devices['Pixel 7']], ['tablet', devices['Galaxy Tab S4']]]) {
    const ctx = await b.newContext({ ...dev }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); });
    const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
    await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForTimeout(2500);
    await d.goto('http://localhost:8765/phone-test.html#home-kitchen'); await d.waitForTimeout(1200);
    const bars = () => d.evaluate(() => [document.querySelector('header.top'), document.getElementById('bottom')].map((e) => !!e && getComputedStyle(e).display !== 'none'));
    T(await d.locator('.view.kitchen').count() === 1, `${nm}: the Kitchen screen is open`);
    T((await bars()).every((x) => !x), `${nm}: full screen: no top bar, no bottom menu`, JSON.stringify(await bars()));
    T(await d.locator('#kitExit').isVisible(), `${nm}: a small "⤡ Menu" button to leave full screen`);
    await d.goBack(); await d.waitForTimeout(800);
    T(await d.locator('.view.kitchen').count() === 1 && (await bars()).every((x) => x), `${nm}: Back shows the top bar and menu again and stays on the Kitchen`, JSON.stringify(await bars()));
    await d.locator('#kitFullBtn').click(); await d.waitForTimeout(600);
    T((await bars()).every((x) => !x), `${nm}: "⛶ Full screen" hides them again`);
    await d.locator('#kitExit').click(); await d.waitForTimeout(600);
    T((await bars()).every((x) => x), `${nm}: "⤡ Menu" shows them`);
    await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForTimeout(1000);
    T(await d.evaluate(() => !document.documentElement.classList.contains('kitfull')), `${nm}: other screens are not affected`);
    await ctx.close(); }
  T(!errs.length, 'no page errors', errs.join(' | ')); console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();
