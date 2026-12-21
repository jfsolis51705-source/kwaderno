const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errs = []; let fails = 0; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => { try { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); } catch {} });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(10000);
  // a new store: sign-up asks the birthday
  await p.goto('http://localhost:8765/merchant-test.html#home'); await p.waitForTimeout(2500);
  T(await p.locator('#bdMonth').count() === 1 && /birthday/i.test(await p.locator('body').innerText()), 'sign-up asks for the birthday (month and day)');
  T(await p.locator('#zodiacBtn:visible').count() === 0, 'no helper button before the store is set up');
  await p.fill('#su-name', 'Aling Test Store'); await p.check('#su-consent'); await p.locator('button[type=submit]').click(); await p.waitForTimeout(500);
  T(/birthday/i.test(await p.locator('#toast').innerText()), 'birthday is required at sign-up', await p.locator('#toast').innerText());
  await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('button[type=submit]').click(); await p.waitForTimeout(2000);
  const prof = await p.evaluate(() => [...window.__store.entries()].find(([k]) => /store\/profile$/.test(k))?.[1]);
  T(prof?.birthMD === '08-05', 'birthday saved as month and day only (no year)', JSON.stringify(prof));
  await p.waitForTimeout(500);
  T(await p.locator('#zodiacBtn').getAttribute('title') === 'Leo', 'helper button shows Leo (born 5 August)', await p.locator('#zodiacBtn').getAttribute('title'));
  if (await p.locator('#dlg[open]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); } // the handwriting-sample offer after sign-up
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(600);
  const chat = await p.locator('#zChat').innerText().catch(() => '');
  T(/^Leo\b/m.test(chat) && !/KELSON/.test(chat.split('\n')[0]) && /Active now/.test(chat), 'Leo with its symbol, Active now', chat.slice(0, 200));
  T(!/Today's store horoscope/.test(chat), 'no horoscope box in the chat');
  await p.fill('#zIn', "what's my horoscope today"); await p.press('#zIn', 'Enter'); await p.waitForTimeout(1500);
  const hsr = (await p.locator('#zChat .zmsg.zfrom:not(.ztyping)').last().innerText()).trim();
  T(/neural network on this phone \(\d+% sure\)/.test(hsr) && /just for fun/i.test(hsr), 'horoscope still there when asked', hsr);
  // not a how-to: KELSON's own brain answers (Owner AI + store data), not a canned "not sure"
  await p.fill('#zIn', 'what should I restock this week?'); await p.press('#zIn', 'Enter'); await p.waitForTimeout(2500);
  const own = (await p.locator('#zChat .zmsg').last().innerText().catch(() => '')).trim();
  T(own.length > 15 && !/not sure|hindi ako sigurado/i.test(own), 'store question answered by KELSON\'s own brain', own);
  for (const [q, want] of [['paano magbenta', /Tap Sell/], ['how to add product?', /Add product/], ['does it work offline', /without internet/], ['what is your name', /I'm Leo/]]) { await p.fill('#zIn', q); await p.press('#zIn', 'Enter'); await p.waitForTimeout(1400); const last = (await p.locator('#zLog .zfrom').last().innerText()); T(want.test(last), `"${q}" → ${last.slice(0, 60)}`, last); }
  const sent = await p.evaluate(() => JSON.stringify([...window.__store.entries()].filter(([k]) => k === 'stores/merchant1').map(([, v]) => v)));
  T(!/08-05|birthMD/.test(sent), 'the birthday is never sent to KELSON');
  await p.screenshot({ path: 'zodiac-shot.png' });
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); })();
