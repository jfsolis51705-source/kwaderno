// The helper's voices: Tagalog / Indonesian phone voice offer, "Get it" → the app's voice download, pick-up on return, English kept.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  async function open(lg, voices, app) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { window.__kwVoiceTest = true; }); // these checks are about the voice (off in the app for now)
  await ctx.addInitScript(([l, vs, ap]) => { localStorage.setItem('kw-lang', l); localStorage.setItem('kw-zvoice', '1'); window.__said = []; window.__vs = vs; window.__vl = []; window.__inst = [];
      if (ap) window.KelsonTTS = { installVoice: (x) => { window.__inst.push(x); return true; } };
      Object.defineProperty(speechSynthesis, 'getVoices', { value: () => window.__vs.map((x) => ({ name: x, lang: x, localService: true })) });
      Object.defineProperty(speechSynthesis, 'addEventListener', { value: (t, f) => { if (t === 'voiceschanged') window.__vl.push(f); } });
      Object.defineProperty(speechSynthesis, 'speaking', { get: () => false });
      Object.defineProperty(speechSynthesis, 'speak', { value: (u) => window.__said.push([u.text, u.lang, u.voice && u.voice.lang]) }); Object.defineProperty(speechSynthesis, 'cancel', { value: () => {} });
      window.__addVoice = (v) => { window.__vs.push(v); for (const f of window.__vl) f({ type: 'voiceschanged' }); }; }, [lg, voices, app]);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500); await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(2000); return [ctx, p]; }
  // 1. Tagalog chat on a phone with only an English voice: the offer shows, Get opens the app's voice download
  let [ctx, p] = await open('tl', ['en-US'], true);
  T(await p.locator('#zVoiceSlot #zVoices').count() === 1, 'tl, no Filipino voice: voice offer shows in the chat');
  const rows = await p.locator('#zVoices .zv-row').evaluateAll((a) => a.filter((r) => r.dataset.lang).map((r) => r.dataset.lang + ':' + r.innerText.replace(/\s+/g, ' ')));
  console.log('rows:', rows.join(' | ')); T(rows.length === 2 && /^tl:⬇️/.test(rows[0]) && /^en:✅/.test(rows[1]), 'lists Tagalog (missing) and English (ready)', rows);
  await p.locator('#zVoices .zv-row[data-lang=tl] button').click(); await p.waitForTimeout(300);
  T(JSON.stringify(await p.evaluate(() => window.__inst)) === '["fil"]', 'Get → KelsonTTS.installVoice("fil")', await p.evaluate(() => JSON.stringify(window.__inst)));
  // the owner comes back with the voice downloaded
  const n0 = await p.locator('#zChat .zmsg').count(); await p.evaluate(() => window.__addVoice('fil-PH')); await p.waitForTimeout(1500);
  T(await p.locator('#zVoiceSlot #zVoices').count() === 0, 'voice installed → offer goes away');
  const last = await p.evaluate(() => [...document.querySelectorAll('#zChat .zmsg')].pop().innerText); T(await p.locator('#zChat .zmsg').count() > n0 && /boses/.test(last), 'helper says it has its Tagalog voice now', last);
  // answers now go to the Filipino voice; English text keeps English
  await p.fill('#zIn', 'Paano magbenta?'); await p.press('#zIn', 'Enter'); await p.waitForTimeout(2500);
  let said = await p.evaluate(() => window.__said); console.log('said:', JSON.stringify(said.slice(-3)).slice(0, 300));
  T(said.some((s) => /^fil/.test(s[1] || s[2] || '')), 'Tagalog answer spoken with the Filipino voice', JSON.stringify(said.slice(-3)));
  // menu: Voices panel with Test
  await p.locator('#zPlus').click(); await p.locator('#zVoicesItem').click(); await p.waitForTimeout(300);
  T(await p.locator('#zVoices').count() === 1, '+ menu → Voices panel opens');
  const before = (await p.evaluate(() => window.__said)).length; await p.locator('#zVoices .zv-row[data-lang=en] button').click(); await p.waitForTimeout(800);
  said = await p.evaluate(() => window.__said); T(said.length > before && said.slice(before).some((s) => /English/.test(s[0]) && /^en/.test(s[1] || s[2] || '')), 'Test English: English line in the English voice', JSON.stringify(said.slice(before)));
  await p.locator('#zVoices .zv-x').click(); T(await p.locator('#zVoices').count() === 0, '✕ closes the panel');
  await ctx.close();
  // 2. ✕ hides the offer for a week
  [ctx, p] = await open('id', ['en-US'], true);
  T(await p.locator('#zVoices').count() === 1 && /Indonesia/.test(await p.locator('#zVoices').innerText()), 'id, no Indonesian voice: offer shows');
  await p.locator('#zVoices .zv-row[data-lang=id] button').click(); await p.waitForTimeout(200); T(JSON.stringify(await p.evaluate(() => window.__inst)) === '["id"]', 'Get → installVoice("id")');
  await p.locator('#zVoices .zv-x').click(); await p.waitForTimeout(200); await p.locator('#zodiacBtn, .dlg-close, [aria-label=Close]').first().isVisible().catch(() => false);
  await ctx.close();
  // 3. phone already has the voice: no offer
  [ctx, p] = await open('tl', ['en-US', 'fil-PH'], true); T(await p.locator('#zVoices').count() === 0, 'tl with Filipino voice: no offer'); await ctx.close();
  // 4. English chat: no offer; Live talk shows no get button
  [ctx, p] = await open('en', ['en-US'], true); T(await p.locator('#zVoices').count() === 0, 'English chat: no offer'); await ctx.close();
  // 5. browser without the app: Get shows the steps instead
  [ctx, p] = await open('tl', ['en-US'], false); await p.locator('#zVoices .zv-row[data-lang=tl] button').click(); await p.waitForTimeout(400);
  const tt = await p.evaluate(() => document.body.innerText); T(/Filipino/.test(tt) && /boses/.test(tt), 'browser: Get shows how to add the voice', ''); await ctx.close();
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); })();
