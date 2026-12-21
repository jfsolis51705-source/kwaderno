// 📞 Live talk (2026-12-22): on/off, listens, answers out loud phrase by phrase, can be interrupted, stops when told.
// The microphone (kwEar), the phone's model (window.KelsonTalk) and its voice are stood in by fakes; ai-bridge.js is the real bridge.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 400))); if (!c) fails++; };
  async function open(lg = 'en', o = {}) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await ctx.addInitScript(([l, o]) => { localStorage.setItem('kw-lang', l); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-zvget-hide', String(Date.now())); if (!o.novoice) window.__kwVoiceTest = true;
      const W = window.__t = { said: [], gen: [], stops: [], heard: '', reply: '', parts: 0, opened: 0, closed: 0, spk: [], tough: 0, on: null, hold: false };
      // the voice: phrases are said one after another, 60 ms each, unless W.hold
      window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; this.rate = 1; this.lang = ''; } addEventListener() {} }; let q = [], busy = false;
      const next = () => { if (busy || !q.length) return; busy = true; const u = q[0]; W.said.push({ t: u.text, r: u.rate, v: u.voice && u.voice.name, at: performance.now(), full: W.full }); const go = () => { if (q[0] !== u) return; if (W.hold) return setTimeout(go, 30); q.shift(); busy = false; u.onend && u.onend({}); next(); }; setTimeout(go, 60); };
      const vs = (o.noTl ? [['Google UK English Male', 'en-GB']] : [['Google UK English Male', 'en-GB'], ['fil-ph-x-fie-local', 'fil-PH'], ['id-id-x-idd-local', 'id-ID']]).map(([name, lang]) => ({ name, lang, localService: true }));
      Object.defineProperty(speechSynthesis, 'getVoices', { value: () => vs }); Object.defineProperty(speechSynthesis, 'speaking', { get: () => busy });
      Object.defineProperty(speechSynthesis, 'speak', { value: (u) => { q.push(u); next(); } }); Object.defineProperty(speechSynthesis, 'cancel', { value: () => { W.cancels = (W.cancels || 0) + 1; q = []; busy = false; } });
      if (o.noai) return;
      window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: o.none ? 'none' : 'ready', size: 3398849280, got: 0, total: 3398849280, ramGB: 8, err: '' }), hears: () => true, generate: (id) => { setTimeout(() => window.__kwAIev('done', id, 'OK'), 50); return 'queued'; }, stop() {}, download: () => 'metered', cancel() {}, remove() {} };
      window.KelsonTalk = { status: () => JSON.stringify({ capable: true, state: o.none ? 'none' : 'ready', size: 2481831936, got: 0, err: '' }), warm() {}, release: () => { W.released = 1; }, stop: (id) => W.stops.push(id), download: () => 'started', cancel() {}, remove() {}, retry() {},
        generate: (id, audio, system, user, max, temp) => { W.gen.push({ audio: audio.length, system, user, temp }); const ev = (...a) => setTimeout(() => window.__kwTalkEv(...a), 0);
          if (audio) { setTimeout(() => window.__kwTalkEv('done', id, W.heard), 40); return 'queued'; }
          const all = /^<\|think\|>/.test(system) ? W.deep || '' : W.reply, w = all.split(/(?<=\s)/); let i = 0; W.full = false; const tick = () => { if (W.stops.includes(id)) return ev('error', id, 'stopped'); i++; window.__kwTalkEv('partial', id, w.slice(0, i).join('')); if (i < w.length) setTimeout(tick, o.slow || 25); else { W.full = true; ev('done', id, all); } }; setTimeout(tick, 30); return 'queued'; } };
      window.kwEar = { open: async (on) => { if (o.nomic) throw new DOMException('no', 'NotAllowedError'); W.opened++; W.on = on; return { speaking: (v) => { W.spk.push(v); W.speaking = v; }, tough: () => { W.tough++; }, clear() {}, close: () => { W.closed++; } }; } };
      /** the owner says something: raw = what the model hears */
      W.talk = (raw, reply = '', v = {}) => { const over = !!W.speaking || !!v.over; W.heard = raw; W.reply = reply; W.on.start(); setTimeout(() => W.on.end({ pcm: new Float32Array(16000), sec: 1.5, over, hz: 130, hi: 160, db: -25, ...v }), 30); };
    }, [lg, o]);
    if (!o.noai) await ctx.addInitScript({ content: BRIDGE });
    const p = await ctx.newPage(); p.on('pageerror', (e) => { errs.push(e.message); console.log('page error:', e.message); }); p.on('dialog', (d) => d.accept());
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500); await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(1500); return [ctx, p]; }
  const w = (p) => p.evaluate(() => ({ ...window.__t, on: null, live: { on: !!document.querySelector('#ltCall'), st: window.__kwLiveTalk?.st.state }, sub: document.querySelector('#ltState')?.textContent, cap: document.querySelector('#ltMe')?.textContent + ' | ' + document.querySelector('#ltZ')?.textContent }));
  const idle = (p) => p.waitForFunction(() => !document.querySelector('#ltCall') || window.__kwLiveTalk.st.state === 'listening', null, { timeout: 15000 });
  const on = async (p) => { const n = await p.evaluate(() => window.__t.said.length); await p.locator('#zCall').click(); await p.waitForFunction((n) => window.__t.said.length > n, n, { timeout: 5000 }); await idle(p); };
  const turn = async (p, raw, reply, v) => { const n = (await w(p)).said.length, g = (await w(p)).gen.length; await p.evaluate(([a, r, v]) => window.__t.talk(a, r, v), [raw, reply, v]); await p.waitForTimeout(120); await idle(p); const x = await w(p); return { ...x, new: x.said.slice(n), asks: x.gen.slice(g).filter((y) => !y.audio) }; };
  let ctx, p, x;

  // --- the pure parts ---
  [ctx, p] = await open('en');
  const pure = await p.evaluate(() => { const L = window.__kwLive, c = (all) => { const k = L.cutter(), out = []; for (let i = 1; i <= all.length; i++) out.push(...k.feed(all.slice(0, i), false)); out.push(...k.feed(all, true)); return { out, tag: k.tag }; };
    return { off: ['Stop listening.', 'Oh hey, sta listening, thank you.', 'Bye bye', 'Paalam na', 'Goodbye KELSON', 'Patayin mo na', 'Turn it off please', "That's all, thanks", 'matikan'].filter((t) => L.command(t, true) !== 'off'),
      hush: ['Stop!', 'Wait', 'Teka lang', 'Sandali', 'Makinig ka muna', 'Tama na', 'Listen to me', 'tunggu dulu', 'Stop talking'].filter((t) => L.command(t, true) !== 'hush'), quiet: L.command('stop', false),
      none: ['How do I stop losing money?', 'Listen, my sales are down today', 'Tama na ba ang presyo ko?', 'Should I stop giving credit?', 'Wait for the supplier or buy now?'].filter((t) => L.command(t, true) !== ''),
      lanes: ['They say it is too expensive', 'Matumal ngayon, ano gagawin ko?', 'Ayaw magbayad ng utang si suki', 'How much profit do I make?', 'Should I buy a freezer?', 'I need to hire a helper', 'hello there'].map(L.lane),
      cut: c('[TONE: URGENT] I hear you. First, put your best seller in front of the store today, then tell your regulars about it!\n\nPLAYBOOK SALES: x'), long: c('[TONE:CALM] One. Two. Three. Four. Five.').out,
      price: [L.price('Magkano ko ibebenta ang sardinas kung puhunan ko ay 20 pesos?'), L.price('The cost is forty pesos, what price should I sell it?'), L.price('How much did I sell today?')],
      num: [L.numbersOk('You sold 500 pesos.', 'sales today 200'), L.numbersOk('You sold 1,200 pesos.', 'sales today ₱1,200.00'), L.numbersOk('Add twenty percent.', 'hi'), L.numbersOk('Talk to them today.', '')],
      heard: [L.heard('[TONE:URGENT] "Mahina ang benta."'), L.heard('[TONE:CALM]'), L.heard('Please provide the recording.')], money: L.say('Benta: ₱1,250.00 today', 'en'),
      tone: [L.tone({ tone: 'CALM', text: 'I sold a lot, great!' }, { hz: 200, db: -15 }, [{ hz: 130, db: -25 }, { hz: 131, db: -25 }]), L.tone({ tone: 'CALM', text: 'what is this' }, { hz: 200, db: -15 }, [{ hz: 130, db: -25 }, { hz: 131, db: -25 }]), L.tone({ tone: 'CALM', text: 'what is this' }, { hz: 132, db: -24 }, [{ hz: 130, db: -25 }, { hz: 131, db: -25 }]), L.tone({ tone: 'CALM', text: 'pagod na ako' }, {}, [])] }; });
  T(!pure.off.length && !pure.hush.length && pure.quiet === 'off', 'stop words in English, Tagalog and Indonesian: "bye" ends it, "teka" hushes, "stop" while quiet ends it', JSON.stringify([pure.off, pure.hush, pure.quiet]));
  T(!pure.none.length, 'a real question with "stop" or "listen" in it is not a command', JSON.stringify(pure.none));
  T(pure.lanes.join() === 'SALES,MARKETING,CREDIT,ACCOUNTING,FINANCE,BUSINESS,', 'each question gets its own playbook', pure.lanes.join());
  T(pure.cut.tag === 'URGENT' && pure.cut.out.length >= 2 && pure.cut.out[0] === 'I hear you.' && !/TONE|PLAYBOOK/.test(pure.cut.out.join(' ')) && pure.cut.out.join(' ').endsWith('about it!'), 'the answer is cut into phrases; the tone tag and leftovers are never said', JSON.stringify(pure.cut));
  T(pure.long.length === 3, 'at most 3 sentences are said', JSON.stringify(pure.long));
  T(pure.price[0]?.lo === 23 && pure.price[0]?.hi === 25 && pure.price[1]?.lo === 46 && pure.price[1]?.hi === 50 && !pure.price[2], 'prices are worked out, not guessed (cost 20 → 23 to 25)', JSON.stringify(pure.price));
  T(pure.num.join() === 'false,true,false,true', 'a number that is not in the records or the question is not said', pure.num.join());
  T(pure.heard[0]?.tone === 'URGENT' && pure.heard[0].text === 'Mahina ang benta.' && !pure.heard[1] && !pure.heard[2], 'the heard words are read, empty ones dropped', JSON.stringify(pure.heard));
  T(pure.money === 'Benta: 1,250 pesos today' || /1,?250 pesos/.test(pure.money), 'money is said the way people say it', pure.money);
  T(pure.tone.join() === 'EXCITED,URGENT,CALM,URGENT', 'tone: a voice raised above the usual one, happy or heavy words', pure.tone.join());

  // --- a conversation ---
  T(await p.locator('#zCall').isVisible() && !(await p.locator('#ltCall').count()), 'the chat has a Live talk button; nothing listens yet');
  await p.locator('#zPlus').click(); await p.locator('#zLive').click(); await p.waitForTimeout(300); T(await p.locator('#ltCall').isVisible(), 'also opens from the + menu'); await p.locator('#ltEnd').click(); await p.evaluate(() => { window.__t.opened = window.__t.closed = 0; window.__t.said = []; });
  await on(p); x = await w(p); T(x.opened === 1 && x.live.on, 'one tap turns it on: the microphone opens and KELSON says hello', JSON.stringify(x.said));
  T(/heard on this device/.test(await p.locator('#ltCall').innerText()), 'it says the voice stays on the device');
  x = await turn(p, '[TONE:CALM] My customers say my prices are too expensive', '[TONE:CALM] Show them what they get for the price. Then offer the smaller pack, so they can still buy today.');
  T(x.new.length >= 2 && !/TONE/.test(JSON.stringify(x.new)), 'answers out loud, in phrases, without the hidden tag', JSON.stringify(x.new));
  T(x.new[0].full === false, 'the first phrase is said while the answer is still being written');
  T(/PLAYBOOK SALES/.test(x.asks[0].user) && !/PLAYBOOK (MARKETING|FINANCE|CREDIT)/.test(x.asks[0].user) && x.asks[0].temp === 0.4 && /STORE FACTS/.test(x.asks[0].user), 'only the sales playbook goes in, with the store facts', x.asks[0].user);
  T(x.live.on && x.live.st === 'listening' && x.closed === 0, 'then it listens again by itself, no tap needed');
  T(/My customers say.*smaller pack/.test(x.cap), 'both sides show as captions');
  await p.screenshot({ path: path.join(process.argv[2] || '.', 'talklive.png') });
  x = await turn(p, '[TONE:CALM] How much are my sales today?', 'You sold 99999 pesos.');
  T(x.asks.length === 0 && x.new.length && !/99999/.test(x.new.map((s) => s.t).join(' ')), 'store numbers come from the records, not the model', JSON.stringify([x.asks.length, x.new]));
  x = await turn(p, '[TONE:CALM] "How much did I sell today?"', 'You sold 99999 pesos.'); T(x.asks.length === 0 && x.new.length, '"How much did I sell today?" too', JSON.stringify(x.asks));
  x = await turn(p, '[TONE:CALM] What price should I sell it if the cost is 20 pesos?', 'Sell it for 500.');
  T(x.asks.length === 0 && /23 to 25/.test(x.new[0]?.t), 'a price question is worked out', JSON.stringify(x.new));
  x = await turn(p, '[TONE:CALM] I need a promo idea to get more customers', '[TONE:WARM] You can earn 5000 pesos a day. Put your best seller in front today.');
  T(x.new.length === 1 && /best seller/.test(x.new[0].t), 'a made-up number is left out, the rest is said', JSON.stringify(x.new));
  x = await turn(p, '[TONE:CALM] I am so tired and stressed, sales are slow, what should I do?', '[TONE:WARM] I hear you, that is heavy. Do just one thing today, count your low stock.');
  T(x.new.length && x.new.every((s) => s.r === 0.9) && /sounds URGENT/.test(x.asks[0].user), 'stressed owner: a slower, calmer voice', JSON.stringify(x.new));
  x = await turn(p, '[TONE:WARM] Great, we sold out of the promo, how do I grow it more?', '[TONE:WARM] That is wonderful. Repeat the promo this week.', { hz: 220, db: -12 });
  T(x.new.length && x.new.every((s) => s.r > 1.04 && s.r < 1.11), 'excited owner: a little faster', JSON.stringify(x.new));

  // --- interrupting ---
  const start = async (raw, reply) => { await p.evaluate(() => { window.__t.hold = true; }); const n = (await w(p)).said.length; await p.evaluate(([a, r]) => window.__t.talk(a, r), [raw, reply]); await p.waitForFunction((n) => window.__t.said.length > n, n, { timeout: 8000 }); return (await w(p)).said.length; };
  const LONG = '[TONE:CALM] First, look at your shelf today. Second, move the slow items to the front. Third, tell your regulars.';
  let n = await start('[TONE:CALM] How do I organize the store?', LONG), c0 = (await w(p)).cancels || 0;
  await p.evaluate(() => { window.__t.on.start(); }); x = await w(p);
  T((x.cancels || 0) > c0 && x.live.st === 'hearing' && x.speaking === false, 'talking over KELSON stops its voice at once', JSON.stringify([x.cancels, c0, x.live]));
  await p.evaluate(() => { const t = window.__t; t.hold = false; t.heard = '[TONE:CALM] Teka lang'; t.on.end({ pcm: new Float32Array(9), sec: 1, over: true, hz: 130, db: -25 }); }); await p.waitForTimeout(500); x = await w(p);
  T(x.said.length === n && x.live.on && x.live.st === 'listening' && /all ears/.test(x.sub), '"teka lang" → KELSON is quiet and listens, still on', JSON.stringify([x.said.length, n, x.live, x.sub]));
  n = await start('[TONE:CALM] How do I organize the store?', LONG); await p.evaluate(() => { window.__t.on.start(); }); await p.waitForTimeout(100);
  await p.evaluate(() => { const t = window.__t; t.hold = false; t.heard = '[TONE:CALM] First, look at your shelf today'; t.on.end({ pcm: new Float32Array(9), sec: 1, over: true, hz: 130, db: -25 }); }); await p.waitForTimeout(700); x = await w(p);
  T(x.said.length > n && x.tough >= 1, 'its own voice in the microphone is ignored and it goes on', JSON.stringify(x.said.slice(n)));
  await idle(p); n = await start('[TONE:CALM] How do I organize the store?', LONG); await p.evaluate(() => { window.__t.on.start(); }); await p.waitForTimeout(60); await p.evaluate(() => { window.__t.hold = false; window.__t.on.drop(); }); await p.waitForTimeout(600); x = await w(p);
  T(x.said.length > n, 'a cough or a door: KELSON picks up where it was', JSON.stringify(x.said.slice(n))); await idle(p);
  x = await turn(p, '[TONE:CALM] How should I remind the people who owe me?', '[TONE:CALM] Remind them politely before payday.'); T(/PLAYBOOK CREDIT/.test(x.asks[0]?.user || ''), 'the next question goes to its own playbook', x.asks[0]?.user);

  // a pause in the middle of a sentence: both halves are read together
  n = (await w(p)).gen.length; await p.evaluate(() => { const t = window.__t; t.heard = '[TONE:CALM] How do I'; t.reply = '[TONE:CALM] Write the steps on paper first.'; const v = { sec: 1, hz: 130, db: -25 }; t.on.start(); t.on.end({ ...v, pcm: new Float32Array(16000) }); t.on.start(); t.heard = '[TONE:CALM] How do I organize my helper'; t.on.end({ ...v, pcm: new Float32Array(16000) }); }); await p.waitForTimeout(200); await idle(p); x = await w(p);
  T(x.gen.slice(n).filter((g) => !g.audio).length === 1 && Math.round(x.gen.filter((g) => g.audio).slice(-1)[0].audio / 1000) === 94, 'a pause mid-sentence: the two halves are heard as one', JSON.stringify(x.gen.slice(n).map((g) => g.audio)));

  // the smart back layer: a strategy question also gets a slower, thought-through follow-up, with no made-up numbers
  await p.evaluate(() => { window.__t.deep = '[TONE:CALM] Before any loan, see if the profit can pay it by itself. You will earn 777 pesos.'; }); n = (await w(p)).said.length;
  await p.evaluate(() => window.__t.talk('[TONE:CALM] Should I take a loan to open a second store?', '[TONE:CALM] Protect your cash first.')); await p.waitForFunction(() => /💡/.test(document.querySelector('#ltZ').textContent), null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(300); x = await w(p);
  const f = x.said.slice(n).map((s) => s.t); T(/Protect your cash/.test(f[0]) && /Before any loan/.test(f.join(' ')) && !/777/.test(f.join(' ')), 'quick answer first, then the thought-through follow-up; its made-up number is left out', JSON.stringify(f)); await idle(p);
  // a computer's browser has no live-ear.js: the light detector finds the words
  const le = await p.evaluate(() => { const ev = [], E = window.__kwLiveTalk.lightEar({ start: () => ev.push('start'), end: (v) => ev.push(v.pcm.length), drop: () => ev.push('drop') }, 48000), f = (ms, a) => { for (let t = 0; t < ms; t += 1024 / 48) E.frame(Float32Array.from({ length: 1024 }, (_, i) => a * Math.sin(i / 6))); }; f(1300, 0.002); f(900, 0.4); f(1000, 0.002); return ev; });
  T(le[0] === 'start' && le[1] > 16000 && le.length === 2, 'light voice detector: one sentence, at 16 kHz', JSON.stringify(le));

  // --- ending ---
  await p.evaluate(() => window.__t.talk('[TONE:CALM] Stop listening')); await p.waitForTimeout(400); x = await w(p);
  T(!x.live.on && x.closed === 1 && x.released === 1, '"stop listening" turns the microphone off', JSON.stringify([x.live, x.closed]));
  await on(p); await p.locator('#ltEnd').click(); x = await w(p); T(!x.live.on && x.closed === 2, 'End call turns it off');
  await on(p); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(300); x = await w(p); T(x.closed === 3 && !x.live.on, 'leaving the app turns the microphone off', x.closed);
  await ctx.close();

  // --- Tagalog ---
  [ctx, p] = await open('tl'); await on(p); x = await w(p); T(x.said[0].v === 'fil-ph-x-fie-local', 'Tagalog: greets in the Filipino voice', JSON.stringify(x.said));
  x = await turn(p, '[TONE:CALM] Matumal ang benta ko, ano ang dapat kong gawin?', '[TONE:WARM] Kaya natin iyan. Isama mo sa bundle ang pinakamabenta mo.'); T(/in natural spoken Tagalog/.test(x.asks[0].user) && x.new.every((s) => s.v === 'fil-ph-x-fie-local') && x.new.length, 'a Tagalog question is answered in Tagalog', JSON.stringify(x.new));
  x = await turn(p, '[TONE:CALM] How can I get more customers this week?', '[TONE:CALM] Tell your regulars about a bundle.'); T(/in simple spoken English/.test(x.asks[0].user) && x.new.every((s) => /English/.test(s.v)), 'an English question is answered in English', JSON.stringify([x.asks[0].user.slice(-60), x.new])); await ctx.close();
  [ctx, p] = await open('tl', { noTl: true }); await on(p); x = await turn(p, '[TONE:CALM] Paano ako makakakuha ng maraming customer?', '[TONE:CALM] Tell your regulars about a bundle.'); T(/simple spoken English/.test(x.asks[0]?.user || ''), 'no Filipino voice on the phone: it answers in English', JSON.stringify(x.new)); await ctx.close();

  // --- when it can't ---
  [ctx, p] = await open('en', { nomic: true }); await p.locator('#zCall').click(); await p.waitForTimeout(400); T(/microphone wasn't allowed/.test((await w(p)).sub), 'microphone refused: it says so and stays off'); await ctx.close();
  [ctx, p] = await open('en', { none: true }); await p.locator('#zCall').click(); await p.waitForTimeout(1500); T(/downloads on Wi-Fi/.test((await w(p)).sub) && await p.locator('#ltAiData').isVisible(), 'not downloaded yet, on mobile data: waits for Wi-Fi, the owner may choose mobile data', (await w(p)).sub);
  await p.evaluate(() => { let k = 0; const S = { capable: true, state: 'downloading', size: 3398849280, got: 9e8, total: 3398849280, ramGB: 8 }; window.KelsonAI.download = () => 'started'; window.KelsonAI.status = () => JSON.stringify(++k > 4 ? { ...S, state: 'ready', got: S.total } : S); }); await p.locator('#ltAiData').click(); await p.waitForTimeout(200); T(/26%/.test(await p.locator('#ltAiPct').innerText()), 'the download shows its progress'); await p.waitForFunction(() => window.__t.opened === 1, null, { timeout: 12000 }).catch(() => {}); T((await w(p)).opened === 1 && await p.locator('#ltAi').isHidden(), 'when it is ready the call starts by itself'); await ctx.close();
  [ctx, p] = await open('en', { noai: true }); await p.locator('#zCall').click(); await p.waitForTimeout(1800); T(/needs KELSON AI on the phone/.test((await w(p)).sub), 'a browser with no KELSON AI: it says so, no other AI is used'); await ctx.close();
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); })();
