// 💬 Talk to KELSON support (owner, 2026-12-22) + up to 10 saved answers per question.
// ＋ → Talk to KELSON support: messages go to reports/<uid> as kind "support" (names and long numbers taken out), not to the helper;
// the Super Admin's reply comes back into the chat; End returns to the helper. A saved answer with 10 wordings is said in turns.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  const openChat = async () => { await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(2000); };
  const lastZ = async () => (await p.locator('#zChat .zmsg.zfrom').last().innerText()).trim();
  const sup = () => p.evaluate(() => [...window.__store.entries()].filter(([k]) => /^reports\//.test(k)).flatMap(([k, v]) => (v.items || []).filter((x) => x.kind === 'support').map((x) => ({ ...x, path: k }))));
  await openChat();
  await p.locator('#zPlus').click(); await p.locator('#zSupport').click(); await p.waitForTimeout(800);
  T(await p.locator('#zSupBar').isVisible() && /KELSON support/.test(await p.locator('#zSupBar').innerText()) && /passwords/.test(await p.locator('#zSupBar').innerText()), '＋ → Talk to KELSON support shows the support bar with the privacy note');
  T(/connected to KELSON support/.test(await lastZ()), 'the helper says you are connected to support', await lastZ());
  await p.fill('#zIn', 'My printer stopped working. Call Aling Nena at 09171234567'); await p.press('#zIn', 'Enter'); await p.waitForTimeout(2500);
  let s = await sup();
  T(s.length === 1 && s[0].status === 'open' && /printer stopped working/.test(s[0].text) && !/Nena|0917/.test(s[0].text), 'the message goes to support (open), names and numbers taken out', JSON.stringify(s));
  T(/Sent to support/.test(await lastZ()) && !(await p.locator('#zChat .ztyping').count()), 'the helper does not answer it, only says it was sent', await lastZ());
  await p.evaluate(([path, id]) => { const d = window.__store.get(path); d.items = d.items.map((x) => x.id === id ? { ...x, status: 'answered', reply: 'Turn the printer off and on, then pair it again in Settings → Printer.', by: 'Super Admin' } : x); window.__store.set(path, d); }, [s[0].path, s[0].id]);
  await p.waitForFunction(() => [...document.querySelectorAll('#zChat .zmsg.zfrom')].some((m) => /pair it again/.test(m.innerText)), null, { timeout: 12000 }).catch(() => {});
  const all = await p.locator('#zChat .zmsg.zfrom').allInnerTexts(); const rep = all.find((x) => /pair it again/.test(x));
  T(!!rep && /KELSON support/.test(rep), 'the Super Admin\'s reply shows in the chat, marked KELSON support', all.slice(-2).join(' || '));
  await p.locator('#zSupEnd').click(); await p.waitForTimeout(600);
  T(!(await p.locator('#zSupBar').count()) && /back/i.test(await lastZ()), 'End leaves support and the helper is back');
  await p.fill('#zIn', 'how much are my sales today'); await p.press('#zIn', 'Enter'); await p.waitForTimeout(3500);
  T((await sup()).length === 1, 'after End, questions go to the helper again, not to support');
  // up to 10 saved answers: said in turns
  await p.evaluate(async () => { const alts = Array.from({ length: 10 }, (_, i) => `Backup way ${i + 1}: open Settings then Backup.`); const db = await window.claude.use('db');
    await db.doc('network/answers').set({ items: [{ id: 'm1', q: 'how do I back up my store data', a: alts[0], alts, lang: 'en', at: new Date().toISOString() }], v: 2 }); }); await p.waitForTimeout(1500);
  const got = []; for (let i = 0; i < 4; i++) { await p.fill('#zIn', 'how do I back up my store data'); await p.press('#zIn', 'Enter'); await p.waitForTimeout(2600); got.push(await lastZ()); }
  const nums = got.map((x) => (x.match(/Backup way (\d+)/) || [])[1]).filter(Boolean);
  T(nums.length === 4 && nums.every((n, i) => i === 0 || n !== nums[i - 1]), 'a saved question with 10 answers is answered with one of them, never the same twice in a row', JSON.stringify(got.map((x) => x.slice(0, 40))));
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
