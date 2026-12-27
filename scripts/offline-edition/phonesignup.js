// Phone app: the first screen asks the country, then only that country's languages (owner, 2026-12-20).
// Needs the built app at http://localhost:8796/app/ (see phonemenu.js).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + g)); if (!c) fails++; };
  const errs = []; const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/supabase\.co/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://localhost:8796/app/index.html'); await p.waitForTimeout(5000);
  T(await p.locator('#kwWelcome').isVisible() && (await p.locator('#kwSlides .kw-slide').count()) === 4, 'a new phone first shows the 4 welcome slides (tech background)');
  await p.click('#kwNext'); await p.waitForTimeout(500); T(await p.locator('#kwWelcome .kw-dots button.on').evaluate((x) => [...x.parentNode.children].indexOf(x)) === 1, 'Next goes to slide 2');
  await p.click('#kwSkip'); await p.waitForTimeout(300); T(!(await p.locator('#kwWelcome').count()), 'Skip closes the slides');
  T(await p.locator('#countryFirst').isVisible() && !(await p.locator('#acctFirst').count()), 'a new phone opens on "Choose your country" only');
  await p.click('#cf-PH'); await p.waitForTimeout(500);
  T(await p.locator('#acctFirst').isVisible(), '…then the languages and "create your KELSON account"');
  T(await p.locator('#langToggle').isHidden(), 'no language switch at the top');
  const langs = () => p.locator('#afLang button').evaluateAll((e) => e.map((x) => x.id.slice(7)));
  T(!(await p.locator('#afCountry-ID').count()) && /Philippines/.test(await p.locator('#afCountryNow').innerText()), 'the country is not asked again: Philippines shown, no Indonesia button');
  T(JSON.stringify(await langs()) === '["en","tl"]', 'Philippines → English, Tagalog', JSON.stringify(await langs()));
  await p.click('#afLang-tl'); await p.waitForTimeout(300); T(/Gumawa/.test(await p.locator('#afCreate').innerText()), '…Tagalog screen');
  await p.click('#afCountryChange'); await p.waitForTimeout(400); await p.click('#cf-ID'); await p.waitForTimeout(500);
  T(JSON.stringify(await langs()) === '["en","id"]' && /Create/.test(await p.locator('#afCreate').innerText()), 'Indonesia → English, Bahasa Indonesia (English stays the default; owner, 2026-12-22)', JSON.stringify(await langs()));
  await p.screenshot({ path: process.argv[2] + '/signup-country.png' });
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? 'FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();
