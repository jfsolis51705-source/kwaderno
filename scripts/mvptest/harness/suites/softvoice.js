// The helper finishes its sentence (owner, 2026-12-23: "in the chat if your still typing the chat will still talk finish its sentence or report";
// "make sure the voice will finish talking before user can ask question again"): typing never stops it; Send lets the sentence being said end,
// drops the rest and then says the new answer; tapping 🎤 while it talks waits for the sentence too. Fake voice: each sentence takes 1.5 s.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__kwVoiceTest = true; localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-zvoice', '1'); localStorage.setItem('kw-zvreal', 'off'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zweb', 'off');
    const L = window.__vlog = []; let cur = null, q = [];
    const pump = () => { if (cur || !q.length) return; const u = cur = q.shift(); L.push({ e: 'start', t: u.text, at: Date.now() }); u.dispatchEvent(new Event('start'));
      setTimeout(() => { if (cur !== u) return; cur = null; L.push({ e: 'end', t: u.text, at: Date.now() }); u.dispatchEvent(new Event('end')); pump(); }, 1500); };
    Object.defineProperty(speechSynthesis, 'getVoices', { value: () => [{ name: 'English UK', lang: 'en-GB', localService: true }] });
    Object.defineProperty(speechSynthesis, 'speaking', { get: () => !!cur }); Object.defineProperty(speechSynthesis, 'pending', { get: () => q.length > 0 });
    Object.defineProperty(speechSynthesis, 'speak', { value: (u) => { q.push(u); setTimeout(pump, 0); } });
    Object.defineProperty(speechSynthesis, 'resume', { value: () => {} });
    Object.defineProperty(speechSynthesis, 'cancel', { value: () => { L.push({ e: 'cancel', at: Date.now(), mid: cur ? cur.text : null }); const u = cur; cur = null; q = []; if (u) u.dispatchEvent(new Event('end')); } }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500); await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '01'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(4000);
  const send = async (q) => { await p.fill('#zIn', q); await p.press('#zIn', 'Enter'); };
  const startsAfter = (t) => p.evaluate((t0) => window.__vlog.filter((x) => x.at >= t0), t);
  // a long answer starts speaking
  let t0 = await p.evaluate(() => Date.now()); await send('what is cash flow and how do I keep it healthy?');
  await p.waitForFunction((t) => window.__vlog.some((x) => x.e === 'start' && x.at >= t), t0, { timeout: 8000 }).catch(() => {});
  let l = await startsAfter(t0); const first = l.find((x) => x.e === 'start'); T(!!first, 'the answer is spoken', JSON.stringify(l));
  // typing does not stop it
  await p.waitForTimeout(300); const c0 = (await startsAfter(t0)).filter((x) => x.e === 'cancel').length; await p.fill('#zIn', 'what is mark'); await p.waitForTimeout(300);
  T((await startsAfter(t0)).filter((x) => x.e === 'cancel').length === c0, 'typing keeps the helper talking');
  // Send while it is mid-sentence: the sentence ends, then the next answer (the rest of the old one is dropped)
  const tS = await p.evaluate(() => Date.now()); await p.press('#zIn', 'Enter');
  await p.waitForTimeout(4500); l = await startsAfter(tS);
  const cut = l.find((x) => x.e === 'cancel' && x.mid); T(!cut, 'Send never cuts a sentence in the middle', JSON.stringify(cut));
  const endFirst = (await startsAfter(t0)).find((x) => x.e === 'end' && x.t === first?.t); const nextStart = l.find((x) => x.e === 'start' && (!endFirst || x.at >= endFirst.at));
  const last = await p.evaluate(() => [...document.querySelectorAll('#zChat .zmsg.zfrom')].pop().innerText);
  T(!!endFirst && !!nextStart && last.replace(/\s+/g, ' ').includes(nextStart.t.trim().slice(0, 25)), 'after that sentence the new answer is said (old rest dropped)', JSON.stringify({ endFirst, nextStart, last: last.slice(0, 120) }));
  // tapping 🎤 while it talks waits for the sentence
  await p.waitForTimeout(6000); await send('what is a cash flow forecast and why does it matter?');
  await p.waitForFunction(() => speechSynthesis.speaking, null, { timeout: 8000 }).catch(() => {});
  if (await p.evaluate(() => speechSynthesis.speaking)) { const tM = await p.evaluate(() => Date.now()); await p.locator('#zMic').click(); await p.waitForTimeout(150);
    const ph = await p.getAttribute('#zIn', 'placeholder'); const midCut = (await startsAfter(tM)).find((x) => x.e === 'cancel' && x.mid);
    T(/Finishing my sentence/.test(ph || '') && !midCut, '🎤 while talking: "Finishing my sentence…", no cut', ph + ' ' + JSON.stringify(midCut)); }
  else T(false, '🎤 check: the helper was not talking');
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0); })();
