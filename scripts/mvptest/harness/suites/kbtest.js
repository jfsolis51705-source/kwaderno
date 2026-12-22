const { chromium } = require('playwright'); const SP = process.argv[2];
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 240)}`); if (!c) fails++; };
  const ctx0 = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx0.addInitScript(() => { try { if (!localStorage.getItem('kw-lang')) localStorage.setItem('kw-lang', 'tl'); } catch {} }); /* English is the default now (2026-12-22): these cases are Tagalog */ const d = await ctx0.newPage(); d.on('pageerror', (e) => errors.push(e.message)); d.setDefaultTimeout(5000);
  await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('#aiQ');
  await d.evaluate(async () => { const db = await window.claude.use('db'); await db.doc('customers/vc-rosa').set({ name: 'Aling Rosa' }); });
  const ask = async (q) => { await d.fill('#aiQ', q); await d.press('#aiQ', 'Enter'); await d.waitForTimeout(120); const t = await d.locator('.banner h3').first().textContent(); const body = await d.locator('.banner').first().textContent(); return { t, body }; };
  const cases = [
    ['Paano mapapalaki ang benta ko?', 'Paano mapapalaki ang benta ng tindahan?'],
    ['paano palakihin ang kita ng tindahan', null],
    ['Paano magpresyo ng paninda?', 'Paano magpresyo ng paninda?'],
    ['Bakit may benta pero walang pera?', 'Bakit may benta pero walang pera?'],
    ['Paano maningil ng utang ni Aling Rosa?', 'Paano maningil ng utang nang hindi nag-aaway?'],
    ['Anong permit ang kailangan ko?', 'Anong permit ang kailangan ng sari-sari store?'],
    ['ano gagawin sa matumal na paninda', 'Ano ang gagawin sa paninda na hindi nabebenta?'],
    ['Ano ang dapat kong i-restock?', 'Ano ang i-restock'],
    ['Kumita ba ako this month?', 'Kita / tubo'],
    ['Paano manligaw?', 'Pang-negosyo lang ang tanong dito'],
    ['tell me a joke', 'Pang-negosyo lang ang tanong dito'],
    ['gago ka', 'Pang-negosyo lang ang tanong dito'],
    ['Sino ang presidente ng Pilipinas?', 'Pang-negosyo lang ang tanong dito'],
    ['asdfgh', 'Pang-negosyo lang ang tanong dito'],
    ['Paano mag-hire ng accountant para sa tindahan?', null],
  ];
  for (const [q, want] of cases) { const r = await ask(q); console.log(`   ${q} → ${r.t}`); if (want) check(`"${q}"`, r.t === want, r.t); }
  await d.evaluate(async () => { const db = await window.claude.use('db'); const now = Date.now();
    const p = [...window.__store.entries()].find(([k]) => /^products\/[^/]+$/.test(k)); const pid = p[0].split('/')[1];
    for (let i = 0; i < 12; i++) await db.doc('sales/kb' + i).set({ at: new Date(now - i * 864e5 - 3600e3).toISOString(), method: 'cash', customerId: null, total: 5000, subtotal: 5000, discount: 0, voided: false, lines: [{ productId: pid, name: p[1].name, qty: 2, price: 2500, cost: 2000 }] }); });
  await d.waitForTimeout(300);
  let r = await ask('Kumita ba ako this month?'); check('with sales: profit answer from data', r.t === 'Kita sa nakaraang 30 araw', r.t);
  r = await ask('Paano mapapalaki ang benta ko?');
  check('guidance shows the store\'s own numbers', r.body.includes('Para sa tindahan mo'), r.body);
  await d.waitForTimeout(300); await d.getByRole('button', { name: '👍 Oo' }).click(); await d.waitForTimeout(150);
  r = await ask('Paano kumuha ng lisensya sa pagtitinda ng yelo para sa tindahan?');
  await d.waitForTimeout(400);
  const qs = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^questions\//.test(k)).map(([, v]) => v));
  check('business questions are saved', qs.length >= 10, qs.length);
  check('off-topic, jokes and insults are not saved', !qs.some((x) => /manligaw|joke|gago|presidente|asdfgh/i.test(x.q)), JSON.stringify(qs.map((x) => x.q)));
  check('customer names removed before saving', qs.some((x) => x.q.includes('Customer 1')) && !qs.some((x) => x.q.includes('Aling Rosa')), JSON.stringify(qs.map((x) => x.q)));
  check('feedback saved', qs.some((x) => x.helpful === true));
  check('unanswered business question is marked for the admin', qs.some((x) => x.kind === 'none'), JSON.stringify(qs.map((x) => [x.q, x.kind])));
  await d.waitForTimeout(3000); // summary is written after 2.5 s
  const sum = await d.evaluate(() => { const k = [...window.__store.keys()].find((k) => /^stores\/tester$/.test(k)); return k ? window.__store.get(k).asks : null; });
  check('store summary carries the questions to the admin', Array.isArray(sum) && sum.length >= 10, JSON.stringify(sum)?.slice(0, 200));
  // ---- Super Admin
  await d.evaluate(() => { const j = window.__sample?.json; window.__sample = Object.assign(async () => ({ text: '' }), { json: async (p) => p.includes('You write short, practical guidance') ? { offtopic: false, q: 'Paano magtinda ng yelo sa tindahan?', cat: 'Paglago', keywords: ['yelo', 'ice', 'freezer', 'lisensya'], bullets: ['Siguraduhing malinis ang tubig at lalagyan.', 'Kuwentahin ang dagdag na kuryente ng freezer.', 'Itanong sa munisipyo kung may kailangang permit.'], steps: ['Alamin ang presyo ng yelo sa paligid.'], link: 'expenses' } : (j ? j(p) : {}) }); });
  await d.setViewportSize({ width: 1366, height: 900 });
  await d.goto('http://localhost:8765/phone-test.html#admin-kb'); await d.waitForSelector('text=Knowledge — questions from stores'); await d.waitForTimeout(300);
  const kpis = await d.locator('.kpi .value').allTextContents(); console.log('   admin KPIs', kpis.join(' | '));
  const rows = await d.locator('.list li').allTextContents(); console.log('   needs an answer:', rows.length, '|', rows.slice(0, 2).map((x) => x.slice(0, 80)).join(' || '));
  check('admin sees the unanswered question', rows.some((x) => /yelo/i.test(x)), rows.join(' || '));
  await d.screenshot({ path: SP + '/kb-admin.png' });
  await d.locator('.list li', { hasText: 'yelo' }).getByRole('button', { name: /^(Answer|Write new)$/ }).click(); await d.waitForSelector('dialog[open] #kbQ');
  await d.getByRole('button', { name: '✨ Draft with KELSON AI' }).click(); await d.waitForTimeout(200);
  check('Claude draft fills the editor', (await d.locator('#kbBullets').inputValue()).includes('freezer'), await d.locator('#kbBullets').inputValue());
  await d.screenshot({ path: SP + '/kb-editor.png' });
  await d.getByRole('button', { name: 'Publish to all stores' }).click(); await d.waitForTimeout(300);
  const pub = await d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^network\/kb\/items\//.test(k)).map(([, v]) => v));
  check('answer published for all stores, with the store\'s wording saved', pub.length === 1 && pub[0].alts.some((a) => /yelo/i.test(a)), JSON.stringify(pub));
  await d.getByRole('button', { name: /Answers \(/ }).click(); check('answer list includes the new one', (await d.locator('.list').textContent()).includes('Paano magtinda ng yelo'));
  // ---- the store now gets the published answer
  await d.setViewportSize({ width: 390, height: 844 }); await d.goto('http://localhost:8765/phone-test.html#home'); await d.waitForSelector('#aiQ');
  r = await ask('Paano kumuha ng lisensya sa pagtitinda ng yelo para sa tindahan?');
  check('store now gets the admin\'s answer', r.t === 'Paano magtinda ng yelo sa tindahan?', r.t);
  await d.screenshot({ path: SP + '/kb-store.png', fullPage: false });
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();
