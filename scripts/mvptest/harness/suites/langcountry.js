// Language lives in Store settings, by country (owner, 2026-12-20): no language switch at the top; Philippines = English + Tagalog,
// Indonesia = English + Bahasa Indonesia; the country is chosen at sign-up only, Settings shows it with its languages.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(2500);
  T(await d.locator('#langToggle').isHidden(), 'no language switch at the top of the screen');
  await d.goto(U + '#home-settings'); await d.waitForTimeout(900);
  const langs = async () => d.locator('#countryCard [id^="opt-"]').evaluateAll((els) => els.map((e) => e.id.slice(4)));
  T(!(await d.locator('#countryCard #opt-ID').count()) && /Philippines/.test(await d.locator('#countryNow').innerText()), 'Settings shows the country (chosen at sign-up), no country switch');
  T(JSON.stringify((await langs()).filter((x) => x.length === 2 && x === x.toLowerCase())) === '["en","tl"]', 'Philippines: English and Tagalog only', JSON.stringify(await langs()));
  await d.locator('#opt-tl').click(); await d.waitForTimeout(400); T(await d.evaluate(() => localStorage.getItem('kw-lang')) === 'tl', '…Tagalog picked');
  await d.locator('#opt-en').click(); await d.waitForTimeout(300); T(await d.evaluate(() => localStorage.getItem('kw-lang')) === 'en', '…back to English');
  await d.screenshot({ path: S + '/langcountry.png' });
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
