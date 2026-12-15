// One helper voice in the chat and Live talk: British male by default for English, the owner's pick otherwise, same pitch for every reply.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const VOICES = [['Samantha', 'en-US'], ['Google UK English Female', 'en-GB'], ['Google UK English Male', 'en-GB'], ['fil-ph-x-fie-local', 'fil-PH'], ['id-id-x-idc-local', 'id-ID']];
  async function open(lg, voices, pick, g) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { window.__kwVoiceTest = true; }); // these checks are about the voice (off in the app for now)
  await ctx.addInitScript(([l, vs, pk, gg]) => { if (gg) localStorage.setItem('kw-zgender', gg); localStorage.setItem('kw-lang', l); localStorage.setItem('kw-zvoice', '1'); localStorage.setItem('kw-zvget-hide', String(Date.now())); if (pk) localStorage.setItem('kw-zvoice-pick', pk); window.__said = [];
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.voice = null; this.lang = ''; this.pitch = 1; this.rate = 1; } addEventListener() {} };
      const list = vs.map(([name, lang]) => ({ name, lang, localService: true }));
      Object.defineProperty(speechSynthesis, 'getVoices', { value: () => list }); Object.defineProperty(speechSynthesis, 'speaking', { get: () => false });
      Object.defineProperty(speechSynthesis, 'speak', { value: (u) => { window.__said.push({ t: u.text, v: u.voice && u.voice.name, p: u.pitch }); setTimeout(() => { u.onend && u.onend({}); }, 5); } });
      Object.defineProperty(speechSynthesis, 'cancel', { value: () => {} }); }, [lg, voices, pick, g]);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500); await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(2000); return [ctx, p]; }
  const ask = async (p, q) => { await p.fill('#zIn', q); await p.press('#zIn', 'Enter'); await p.waitForTimeout(2500); };
  const said = (p) => p.evaluate(() => window.__said);
  // 1. English: British male, one voice, one pitch
  let [ctx, p] = await open('en', VOICES); await ask(p, 'How do I sell?'); await ask(p, 'Paano magbenta?');
  let s = await said(p); console.log('en voices:', [...new Set(s.map((x) => x.v))].join(', '));
  T(s.length >= 2 && s.every((x) => x.v === 'Google UK English Male'), 'English chat: every reply in the British male voice', JSON.stringify(s.map((x) => x.v)));
  T(s.every((x) => x.p === 1), 'same pitch for every reply');
  // the picker lists voices and the choice is used from then on
  await p.locator('#zPlus').click(); await p.locator('#zVoicesItem').click(); await p.waitForTimeout(300);
  const opts = await p.locator('#zVoicePick option').allInnerTexts(); console.log('picker:', opts.join(' | '));
  T(/Auto · English · British · ♂/.test(opts[0]) && opts.length === VOICES.length + 1, 'picker: Auto = British male, plus every phone voice', opts.join(' | '));
  await p.selectOption('#zVoicePick', 'Samantha'); await p.waitForTimeout(500);
  T((await said(p)).slice(-1)[0].v === 'Samantha', 'choosing a voice plays it');
  await p.locator('#zVoices .zv-x').click(); const n = (await said(p)).length; await ask(p, 'How do I add a product?');
  s = (await said(p)).slice(n); T(s.length && s.every((x) => x.v === 'Samantha'), 'chat replies now use the chosen voice', JSON.stringify(s));
  // Live talk shows the same choice
  await p.locator('#zLive').click(); await p.waitForTimeout(800); await p.locator('#ltVoice').click(); await p.waitForTimeout(300);
  T(await p.locator('#ltVoiceBox #zVoicePick').inputValue() === 'Samantha', 'Live talk: 🗣️ Voice shows the same chosen voice');
  T(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Live talk buttons fit the phone width');
  await ctx.close();
  // 2. Tagalog chat with a Filipino voice: that one voice for Tagalog and English replies
  [ctx, p] = await open('tl', VOICES); await ask(p, 'Paano magbenta?'); await ask(p, 'How do I sell?');
  s = await said(p); T(s.length >= 2 && s.every((x) => x.v === 'fil-ph-x-fie-local'), 'Tagalog chat: one Filipino voice for every reply', JSON.stringify(s.map((x) => x.v))); await ctx.close();
  // 3. Tagalog chat, no Filipino voice: British male, Tagalog said in English
  [ctx, p] = await open('tl', VOICES.filter(([, l]) => !/^fil/.test(l))); await ask(p, 'Paano magbenta?');
  s = await said(p); console.log('tl no-voice said:', JSON.stringify(s.slice(-1)));
  T(s.length && s.every((x) => x.v === 'Google UK English Male'), 'no Filipino voice: the British voice for every reply'); await ctx.close();
  // 4. Male / Female: English stays British (JARVIS style); Tagalog and Bahasa use the phone's own voice of that kind, so they sound fluent
  const FV = [['Google UK English Male', 'en-GB'], ['Google UK English Female', 'en-GB'], ['fil-ph-x-fie-local', 'fil-PH'], ['fil-ph-x-fic-local', 'fil-PH'], ['id-id-x-idd-local', 'id-ID'], ['id-id-x-idc-local', 'id-ID']];
  for (const [lg, g, want, q] of [['en', 'male', 'Google UK English Male', 'How do I sell?'], ['en', 'female', 'Google UK English Female', 'How do I sell?'], ['tl', 'male', 'fil-ph-x-fie-local', 'Paano magbenta?'],
    ['tl', 'female', 'fil-ph-x-fic-local', 'Paano magbenta?'], ['id', 'male', 'id-id-x-idd-local', 'Bagaimana cara menjual?'], ['id', 'female', 'id-id-x-idc-local', 'Bagaimana cara menjual?']]) {
    [ctx, p] = await open(lg, FV, null, g); await ask(p, q); s = await said(p);
    T(s.length && s.every((x) => x.v === want), `${lg} · ${g}: every reply in ${want}`, JSON.stringify(s.map((x) => x.v))); await ctx.close(); }
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); })();
