// 🔎 Internet search + Gemma 4 (owner, 2026-12-26: "build it using internet search of gemma4"): an unsure business question is searched in the open
// library (Wikipedia, Wikibooks, Wikivoyage for travel; mocked here), the pages go with the question to KELSON's helper (Gemma 4, mocked), songs and
// films are dropped before it sees them, and the pages it used are credited under the answer. With no Gemma 4, advice questions aren't searched.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); window.__sent = [];
    window.kwChatServer = { ask: async (q, lang, notes, web) => { window.__sent.push({ q, web }); if (window.__down) throw new Error('down'); return { a: 'GEMMA answer.', used: web?.length ? [1] : [] }; } }; });
  const hits = []; let empty = false;
  await ctx.route(/(wikipedia|wikibooks|wikivoyage)\.org\/w\/api\.php/, (r) => { const u = new URL(r.request().url()), q = u.searchParams.get('gsrsearch'), n = u.searchParams.get('gsrlimit'); hits.push({ host: u.host, q });
    const lead = q.toLowerCase(), pages = empty ? {} : u.host === 'en.wikipedia.org' ? { 1: { index: 1, title: 'Song of ' + q, extract: `Song of ${lead} is a song by an American rapper about business.` }, 2: { index: 2, title: 'Guide', extract: `In business, ${lead} is explained here.` } }
      : { 3: { index: 1, title: 'Book', extract: `${lead} chapter one for business.` } };
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ query: { pages }, n }) }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(2000);
  const ask = async (q) => { hits.length = 0; await p.evaluate(() => { window.__sent.length = 0; }); const n0 = await p.locator('#zChat .zmsg:not(.ztyping)').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter');
    await p.waitForFunction((n) => document.querySelectorAll('#zChat .zmsg:not(.ztyping)').length >= n + 2 && !document.querySelector('#zChat .ztyping'), n0, { timeout: 25000 });
    return { a: (await p.locator('#zChat .zmsg.zfrom').last().innerText()).trim(), sent: await p.evaluate(() => window.__sent.slice()), hits: hits.slice() }; };
  await ask('hello');
  // "I want learning tips": his topics as buttons, each a short lesson from the phone; "Logistics proper process?" gets the steps, not the word's history
  { const x = await ask('I want learning tips'); const ch = await p.locator('#zChips .zchip').allInnerTexts(); T(/like to learn/.test(x.a) && ch.length === 10, 'learning tips: his topics to pick from', JSON.stringify(ch));
    for (const [q, re] of [['Logistics proper process?', /1\. Plan what[\s\S]*\n6\. Deliver/], ...ch.map((c) => [c, /./])]) { const y = await ask(q); T(re.test(y.a) && y.a.length > 200 && !/GEMMA/.test(y.a), `"${q}": a lesson from the phone`, y.a); } }
  // the listed topics
  const Q = { contracts: 'can a minor cancel a signed contract with Aling Rosa 09171234567', tourism: 'which island has the most hotel rooms', law: 'is a contract signed by email accepted in court', accounting: 'who invented accounting standards for shops', hardware: 'which hardware items need special storage' };
  const R = {}; for (const [k, q] of Object.entries(Q)) { const r = R[k] = await ask(q); console.log(`  ${k}: ${r.sent.length ? 'searched + Gemma 4' : 'answered by the app itself'} → ${r.a.slice(0, 80).replace(/\s+/g, ' ')}`); }
  const on = Object.values(R).filter((r) => r.sent.length);
  T(on.length >= 3, 'the listed topics are searched and sent to Gemma 4', on.length);
  T(on.every((r) => r.sent[0].web.length >= 1 && r.sent[0].web.every((x) => x.src && x.text && !/^Song of/.test(x.title))), 'pages go with the question; the song is dropped first', JSON.stringify(on[0]?.sent));
  T(on.every((r) => /GEMMA answer\./.test(r.a) && /Sources: Wikipedia “Guide”/.test(r.a)), 'Gemma 4\'s answer is shown and the page it used is credited', on[0]?.a);
  T(on.every((r) => r.hits.some((h) => h.host === 'en.wikibooks.org')), 'Wikibooks (free textbooks) is searched too', JSON.stringify(on[0]?.hits));
  T(R.contracts.sent.length && R.contracts.hits.some((h) => /Philippines/.test(h.q)) && !/Rosa|0917/.test(JSON.stringify([R.contracts.sent, R.contracts.hits])), 'law: the store\'s own country is searched; no name or number leaves', JSON.stringify(R.contracts.hits));
  T(R.tourism.sent.length && R.tourism.hits.some((h) => h.host === 'en.wikivoyage.org'), 'travel: Wikivoyage too', JSON.stringify(R.tourism.hits));
  T(!on.some((r) => r.hits.some((h) => h.host.endsWith('wikivoyage.org')) && r !== R.tourism), 'other topics: no Wikivoyage');
  // his other screenshots: the shop he asked about gets its own advice at once, then what was read online
  for (const [q, re] of [['How to grow my business', /^To grow your store:\n1\. Keep your best sellers/], ['How to grow my restaurant', /^For a restaurant or eatery/], ['How to promote my restaurant', /^For a restaurant or eatery/], ['how to promote my salon', /^For a salon/], ['how to run a hardware store', /^For a hardware store/],
    ['Paano ko palalakihin sari sari store business ko', /^Para lumaki ang tindahan:\n1\. Huwag/], ['paano palalaguin ang tindahan ko', /^Para lumaki ang tindahan:\n1\. Huwag/]]) {
    const n = await p.locator('#zChat .zmsg.zfrom').count(); await ask(q); await p.waitForFunction((k) => document.querySelectorAll('#zChat .zmsg.zfrom:not(.ztyping)').length >= k + 2, n, { timeout: 10000 }).catch(() => {});
    const all = (await p.locator('#zChat .zmsg.zfrom:not(.ztyping)').allInnerTexts()).slice(n); T(re.test(all[0] || '') && /(looked it up|Naghanap din ako) online:[\s\S]*(Sources|Pinagmulan): Wikipedia/.test(all[1] || ''), `"${q}": its own advice, then the online answer with its source`, JSON.stringify(all)); }
  { const x = await ask('how do I add a coffee shop branch'); await p.waitForTimeout(800); T(!(await p.evaluate(() => window.__sent.length)), 'an app how-to is not searched online', x.a); }
  empty = true; let r = await ask('which country signed the first trade contract'); empty = false;
  if (r.sent.length) T(r.sent[0].web.length === 0 && /GEMMA answer\.$/.test(r.a), 'nothing found: Gemma 4 still answers, no source shown', r.a); else console.log('  (answered by the app itself: ' + r.a.slice(0, 60) + ')');
  await p.evaluate(() => { window.__down = true; }); r = await ask('ideas for hospitality training of staff in tourism');
  T(!/Song of|GEMMA|Here's what I found/.test(r.a), 'Gemma 4 can\'t be reached: no raw page is shown for an advice question', r.a);
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0); })();
