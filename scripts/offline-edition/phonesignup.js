// Phone app: the first screen asks the country, then only that country's languages (owner, 2026-12-20).
// Needs the built app at http://localhost:8796/app/ (see phonemenu.js).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + g)); if (!c) fails++; };
  const errs = []; const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8796/app/index.html'); await p.waitForTimeout(5000);
  T(await p.locator('#acctFirst').isVisible(), 'a new phone opens on "create your KELSON account"');
  T(await p.locator('#langToggle').isHidden(), 'no language switch at the top');
  const langs = () => p.locator('#afLang button').evaluateAll((e) => e.map((x) => x.id.slice(7)));
  await p.click('#afCountry-PH'); await p.waitForTimeout(400);
  T(JSON.stringify(await langs()) === '["en","tl"]', 'Philippines → English, Tagalog', JSON.stringify(await langs()));
  await p.click('#afLang-tl'); await p.waitForTimeout(300); T(/Gumawa/.test(await p.locator('#afCreate').innerText()), '…Tagalog screen');
  await p.click('#afCountry-ID'); await p.waitForTimeout(400);
  T(JSON.stringify(await langs()) === '["en","id"]' && /Buat akun/.test(await p.locator('#afCreate').innerText()), 'Indonesia → English, Bahasa Indonesia (switched to Bahasa)', JSON.stringify(await langs()));
  await p.screenshot({ path: process.argv[2] + '/signup-country.png' });
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? 'FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();
