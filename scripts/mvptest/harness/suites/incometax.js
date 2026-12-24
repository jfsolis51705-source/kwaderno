// 📒 Income summary + small-store income tips (owner, 2026-12-24: "make sure the system will help Philippines set up for income tax report";
// "promote no tax law for small business under micro entrepreneur tips how to do it"; "always mention always check to professional"; "dont mention
// BIR"): Reports → Income summary per quarter and year (owner PIN) with copy and downloads; the chat explains the BMBE and the ₱250,000 0% bracket,
// keeps only the store's country, always ends with "check with an accountant or a lawyer", and never names the revenue office.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 500))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-zai', 'off'); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(15000);
  const U = 'http://localhost:8765/phone-test.html';
  await d.goto(U + '#reports'); await d.waitForTimeout(3000);
  const y = new Date().getFullYear();
  await d.evaluate(async (y) => { const db = await window.claude.use('db');
    await db.doc('sales/it1').set({ at: new Date(y, 0, 10, 9).toISOString(), method: 'cash', subtotal: 100000, total: 100000, discount: 0, lines: [{ name: 'Inc A', qty: 10, price: 10000, cost: 7000 }] });
    await db.doc('sales/it2').set({ at: new Date(y, 4, 10, 9).toISOString(), method: 'cash', subtotal: 50000, total: 45000, discount: 5000, lines: [{ name: 'Inc B', qty: 5, price: 10000, cost: 6000 }] });
    await db.doc('sales/it3').set({ at: new Date(y, 4, 11, 9).toISOString(), method: 'cash', subtotal: 9999, total: 9999, voided: true, lines: [{ name: 'Inc V', qty: 1, price: 9999, cost: 1 }] });
    await db.doc('expenses/ie1').set({ date: `${y}-02-03`, amount: 20000, category: 'rent', note: 'rent' }); }, y);
  await d.goto(U + '#home'); await d.waitForTimeout(400); await d.goto(U + '#reports'); await d.waitForTimeout(2000);
  T(await d.locator('#incCard').count() === 1 && await d.locator('#incOpen').count() === 1, 'Reports has the Income summary card, closed until the owner opens it');
  await d.locator('#incOpen').click(); await d.waitForTimeout(600);
  if (await d.locator('#repSetPin').count()) { await d.click('#repSetPin'); await d.waitForTimeout(500); await d.fill('#newPin', '2580'); await d.fill('#newPin2', '2580'); await d.locator('#dlg button', { hasText: /Save|I-save/ }).first().click(); await d.waitForTimeout(1200); }
  if (!(await d.locator('#incCopy').count())) { if (await d.locator('#dlg[open]').count() && !(await d.locator('#lockPin').count())) await d.keyboard.press('Escape'); await d.waitForTimeout(300); if (await d.locator('#incOpen').count()) await d.locator('#incOpen').click(); await d.waitForTimeout(700); }
  if (await d.locator('#lockPin').count()) { await d.fill('#lockPin', '2580'); await d.locator('#dlg').getByRole('button', { name: 'Unlock' }).click(); await d.waitForTimeout(900); }
  const card = await d.locator('#incCard').innerText();
  T(await d.locator('#incCopy').count() === 1, 'after the owner PIN the summary opens', card.slice(0, 300));
  T(/Q1[\s\S]*Q2[\s\S]*Q3[\s\S]*Q4[\s\S]*Year/.test(card), 'columns: Q1, Q2, Q3, Q4 and the year');
  T(/Gross sales/.test(card) && /Cost of goods sold/.test(card) && /Expenses/.test(card) && /Net income/.test(card), 'rows: gross sales, cost of goods sold, expenses, net income');
  const txt = await d.evaluate(async () => { document.getElementById('incCopy').click(); await new Promise((r) => setTimeout(r, 400)); return navigator.clipboard.readText().catch(() => ''); });
  // year: gross 1500 (1000 + 450 + 50 discount), net 1450, cogs 700 + 300 = 1000, gross income 450, expenses 200, net income 250; voided left out
  T(/WHOLE YEAR[\s\S]*Gross sales\s+₱1,500\.00[\s\S]*Net sales\s+₱1,450\.00[\s\S]*Cost of goods sold\s+₱1,000\.00[\s\S]*Expenses\s+₱200\.00[\s\S]*Net income\s+₱250\.00/.test(txt), 'year totals right (voided sale left out)', txt.slice(-600));
  T(/^Q1 \d{4}[\s\S]*Net income\s+₱100\.00/m.test(txt), 'Q1: ₱1,000 sales − ₱700 cost − ₱200 rent = ₱100', txt.slice(0, 500));
  T(!/\bBIR\b|revenue office|Bureau/i.test(card + txt), 'the summary names no office');
  const dl = await d.evaluate(async () => { let got = []; const orig = window.claude.use; window.claude.use = async (n) => n === 'downloads' ? { save: async (o) => { got.push(o); } } : orig(n);
    document.getElementById('incCsv').click(); await new Promise((r) => setTimeout(r, 400)); document.getElementById('incTxt').click(); await new Promise((r) => setTimeout(r, 400)); window.claude.use = orig; return got; });
  T(dl[0] && /income-\d{4}\.csv$/.test(dl[0].filename) && /^period,n,gross/.test(dl[0].data) && /,1500\.00,/.test(dl[0].data), 'Download CSV', JSON.stringify(dl[0] || {}).slice(0, 300));
  T(dl[1] && /\.txt$/.test(dl[1].filename) && /Income summary/.test(dl[1].data), 'Download (text)');
  // chat tips
  await d.goto(U + '#home'); await d.waitForTimeout(1500);
  await d.locator('#zodiacBtn').click(); await d.waitForTimeout(800);
  if (await d.locator('#zSaveBd').count()) { await d.selectOption('#bdMonth', '08'); await d.selectOption('#bdDay', '05'); await d.locator('#zSaveBd').click(); await d.waitForTimeout(1500); }
  const ask = async (q) => { const n0 = await d.locator('#zLog .zfrom').count(); await d.locator('#zIn').fill(q); await d.keyboard.press('Enter');
    await d.waitForFunction((n) => document.querySelectorAll('#zLog .zfrom').length > n && !document.querySelector('#zLog .ztyping'), n0, { timeout: 15000 }).catch(() => {}); await d.waitForTimeout(400);
    return d.evaluate(() => { const z = [...document.querySelectorAll('#zLog .zfrom')]; return z.length ? z[z.length - 1].textContent : ''; }); };
  let a = await ask('what is a BMBE and should I register?');
  T(/BMBE|Micro Business/i.test(a) && /no income tax/i.test(a) && /Negosyo Center/.test(a), 'chat: BMBE answer explains no income tax and how to register', a.slice(0, 400));
  T(/accountant|lawyer/i.test(a), 'chat: it says to check with a professional', a.slice(-200));
  a = await ask('does a small store pay income tax?');
  T(/250,000/.test(a) && /0%/.test(a) && /Income summary/.test(a), 'chat: small-store income tax tip (₱250,000 0%, Income summary)', a.slice(0, 400));
  a = await ask('which permits does a small store need?');
  T(/barangay clearance/i.test(a) && !/Indonesia:|NIB/.test(a) && /accountant|lawyer/i.test(a), 'chat in a Philippine store: permits for the Philippines only, with the professional line', a.slice(0, 400));
  const all = await d.locator('#zLog').innerText();
  T(!/\bBIR\b|Bureau of Internal Revenue|\bRDO\b/.test(all), 'chat never names the revenue office', all.slice(0, 300));
  // Indonesia: only the Indonesian part
  await d.evaluate(async () => { const db = await window.claude.use('db'); const r = await db.doc('store/profile').get(); await db.doc('store/profile').set({ ...(r.exists ? r.data() : {}), country: 'ID' }); });
  await d.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^kw-zphrases|^kw-zlearned/.test(k)) localStorage.removeItem(k); });
  await d.keyboard.press('Escape'); await d.waitForTimeout(400); await d.goto(U + '#reports'); await d.waitForTimeout(800); await d.goto(U + '#home'); await d.waitForTimeout(1500);
  const btn = await d.locator('#zodiacBtn').count();   if (btn) await d.locator('#zodiacBtn').click(); await d.waitForTimeout(1200);
  if (await d.locator('#zSaveBd').count()) { await d.selectOption('#bdMonth', '08'); await d.selectOption('#bdDay', '05'); await d.locator('#zSaveBd').click(); await d.waitForTimeout(1500); }
  console.log('  (Indonesia: helper button ' + btn + ', chat box ' + (await d.locator('#zIn').count()) + ')');
  a = await ask('which permits does a small store need?');
  T(/NIB/.test(a) && !/barangay/i.test(a), 'chat in an Indonesian store: Indonesian permits only', a.slice(0, 400));
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();
