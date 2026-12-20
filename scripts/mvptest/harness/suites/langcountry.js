// Language lives in Store settings, by country (owner, 2026-12-20): no language switch at the top; Philippines = English + Tagalog,
// Indonesia = English + Bahasa Indonesia; picking a country picks a language it has.
const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const S = process.argv[2];
  const ctx = await b.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-autospeak', '0'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#home'); await d.waitForTimeout(2500);
  T(await d.locator('#langToggle').isHidden(), 'no language switch at the top of the screen');
  await d.goto(U + '#home-settings'); await d.waitForTimeout(900);
  const langs = async () => d.locator('#countryCard [id^="opt-"]').evaluateAll((els) => els.map((e) => e.id.slice(4)));
  await d.locator('#opt-PH').click(); await d.waitForTimeout(400);
  T(JSON.stringify((await langs()).filter((x) => x.length === 2 && x === x.toLowerCase())) === '["en","tl"]', 'Philippines: English and Tagalog', JSON.stringify(await langs()));
  await d.locator('#opt-tl').click(); await d.waitForTimeout(400); T(await d.evaluate(() => localStorage.getItem('kw-lang')) === 'tl', '…Tagalog picked');
  await d.locator('#opt-ID').click(); await d.waitForTimeout(400);
  T(JSON.stringify((await langs()).filter((x) => x === x.toLowerCase())) === '["en","id"]', 'Indonesia: English and Bahasa Indonesia', JSON.stringify(await langs()));
  T(await d.evaluate(() => localStorage.getItem('kw-lang')) === 'id', '…Tagalog is not kept in Indonesia: Bahasa Indonesia is picked');
  await d.locator('#opt-en').click(); await d.waitForTimeout(300); await d.locator('#opt-PH').click(); await d.waitForTimeout(400);
  T(await d.evaluate(() => localStorage.getItem('kw-lang')) === 'en', 'back to the Philippines in English: English is kept');
  await d.screenshot({ path: S + '/langcountry.png' });
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
