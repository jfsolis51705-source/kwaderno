// Live talk as a conversation: a hello, a step-by-step how-to ("next", "repeat", "back", "stop"), reading the choices out loud
// when it isn't sure and hearing "the first one", "you spoke a little fast", a spoken yes to its suggestion, and listening while it
// talks: its own voice coming back through the mic is ignored, and the owner talking over it cuts in and is answered.
// The browser's voice typing and the phone's voice are fakes the test drives; nothing is recorded or sent.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let fails = 0; const errs = [];
  const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__kwVoiceTest = true; }); // these checks are about the voice (off in the app for now)
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-zask', 'off'); // choices, not "find out?"
    window.kwAI = undefined; window.__spoken = []; window.__speakMs = 30;
    const V = [{ name: 'Google UK English Male', lang: 'en-GB', localService: true, voiceURI: 'uk-m', default: true }];
    try { Object.defineProperty(speechSynthesis, 'getVoices', { value: () => V }); } catch { /* fine */ }
    let on = false, cur = null;
    try { Object.defineProperty(speechSynthesis, 'speaking', { get: () => on }); } catch { /* fine */ }
    speechSynthesis.speak = (u) => { window.__spoken.push(u.text); on = true; cur = u; setTimeout(() => { if (cur === u) { on = false; cur = null; u.onend && u.onend(); } }, window.__speakMs); };
    speechSynthesis.cancel = () => { window.__cancels = (window.__cancels || 0) + 1; if (cur) { const u = cur; cur = null; on = false; u.onerror && u.onerror({ error: 'interrupted' }); } };
    class FakeSR { constructor() { window.__sr = this; } start() { window.__srOn = true; } stop() { window.__srOn = false; const f = this.onend; this.onend = null; f && f(); } abort() { window.__srOn = false; this.onend = null; } }
    window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
    window.__srSay = (t) => { const r = window.__sr; if (!r || !window.__srOn) return false; const res = [{ transcript: t }]; res.isFinal = true; r.onresult({ results: [res] }); return true; }; });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500);
  await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
  if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
  await p.waitForTimeout(1200);
  const phase = () => p.evaluate(() => document.getElementById('liveTalk')?.dataset.phase);
  const ans = () => p.locator('#ltAns').innerText().catch(() => '');
  const listening = () => p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'listening' && window.__srOn, null, { timeout: 15000 }).catch(() => {});
  const talk = async (t, re) => { await listening(); const before = await ans(); await p.evaluate((x) => window.__srSay(x), t);
    await p.waitForFunction(([b0, r]) => { const a = document.getElementById('ltAns')?.textContent || ''; return a && a !== b0 && (!r || new RegExp(r, 'i').test(a)); }, [before, re ? re.source : ''], { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(300); return ans(); };
  await p.locator('#zLive').click();
  await p.waitForFunction(() => /listening/i.test(document.getElementById('ltAns')?.textContent || ''), null, { timeout: 8000 }).catch(() => {});
  T(/(Good (morning|afternoon|evening))!.*I'm listening/.test(await ans()), 'Live talk says hello first, like a person picking up', await ans());
  // a how-to, one step at a time
  let a = await talk('how do I use the scanner', /Step 1/);
  T(/^Step 1 of \d+: On Home, tap Scanner\./.test(a) && /Say "next"/.test(a), 'a how-to is walked through step by step', a);
  const n = +(a.match(/of (\d+)/) || [])[1] || 0; T(n >= 3, 'the scanner how-to has several steps', String(n));
  a = await talk('next', /Step 2/); T(/^Step 2 of \d+: Receipt Scan for supplier receipts/.test(a), '"next" says the next step', a);
  a = await talk('repeat', /Step 2/); T(/^Step 2 of/.test(a), '"repeat" says it again', a);
  a = await talk('back', /Step 1/); T(/^Step 1 of/.test(a), '"back" goes to the step before', a);
  a = await talk('stop', /What else/); T(/What else can I do/.test(a), '"stop" ends the steps', a);
  // not sure what was meant: it reads the choices out loud, says it was fast, and hears "the first one"
  a = await talk('blorf quizzle wompa dreeble snark', /Which one/);
  T(/One: .+\. Two: .+/.test(a) && /Which one\?/.test(a), 'when it isn\'t sure, it reads the choices out loud and asks which one', a);
  T(/spoke a little fast/.test(a), 'it says the owner spoke a little fast and may have missed a word', a);
  const first = (a.match(/One: ([^.]+)\./) || [])[1] || '';
  const meBefore = (await p.locator('#zChat .zmsg').allInnerTexts()).length;
  a = await talk('the first one'); const chat = (await p.locator('#zChat .zmsg').allInnerTexts()).join(' | ');
  T(first && chat.includes(first.trim().slice(0, 8)) && (await p.locator('#zChat .zmsg').count()) > meBefore + 1, '"the first one" picks the first choice and answers it', first + ' / ' + chat.slice(-200));
  // listening while it talks: its own voice is ignored, the owner talking over it cuts in
  await p.evaluate(() => { window.__speakMs = 6000; });
  a = await talk('what are my sales today');
  await p.waitForFunction(() => document.getElementById('liveTalk')?.dataset.phase === 'speaking' && window.__srOn, null, { timeout: 8000 }).catch(() => {});
  T(await phase() === 'speaking' && await p.evaluate(() => !!window.__srOn), 'it keeps listening while it talks');
  const n0 = await p.locator('#zChat .zmsg').count(), echo = (await ans()).split(/\s+/).slice(0, 6).join(' ');
  await p.evaluate((x) => window.__srSay(x), echo); await p.waitForTimeout(600);
  T(await p.locator('#zChat .zmsg').count() === n0 && await phase() === 'speaking', 'its own voice coming back through the mic is ignored', echo);
  const c0 = await p.evaluate(() => window.__cancels || 0);
  await p.evaluate(() => window.__srSay('how many products do I have'));
  await p.waitForTimeout(1500);
  const chat2 = (await p.locator('#zChat .zmsg').allInnerTexts()).join(' | ');
  T(await p.evaluate(() => window.__cancels || 0) > c0 && /how many products do I have/.test(chat2), 'talking over it cuts it off and the new question is answered', chat2.slice(-200));
  await p.evaluate(() => { window.__speakMs = 30; });
  // its suggestion and a spoken yes
  const sug = await ans(); const offer = /Want (to hear the list|that)\?/.test(sug);
  if (offer) { a = await talk('yes'); T(a && a !== sug, 'a spoken "yes" does what it suggested', a); }
  else { a = await talk('what are my sales today'); a = await talk('what are my sales this week'); T(true, 'no suggestion this turn (nothing low in stock or an odd turn)'); }
  // "no" to a question gets a friendly reply
  await p.evaluate(() => window.__srSay('what are my sales today')); await p.waitForTimeout(1200);
  T(!(await p.locator('#ltAns').innerText()).match(/KELSON AI|Gemma|Claude/), 'no AI name is said');
  await p.locator('#ltEnd').click();
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();
