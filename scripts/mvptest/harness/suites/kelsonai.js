// KELSON AI on the phone (Android app): the chat asks it only when KELSON's own brain isn't sure, labels its answer,
// a chat photo gets "Read the writing", and the Settings card shows the download. Without the app's bridge nothing changes.
// The phone's model is stood in by a fake (window.KelsonAI) that answers instantly; ai-bridge.js is the real bridge.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  async function open(withAI, state = 'ready') { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); });
    if (withAI) { await ctx.addInitScript((st) => { window.__aiAsked = [];
        window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: st, size: 3398849280, got: 0, total: 3398849280, ramGB: 8, err: '' }),
          generate: (id, image, system, user) => { window.__aiAsked.push({ image: !!image, system, user }); setTimeout(() => window.__kwAIev('done', id, image ? '555 tuna adobo | 8' : 'MOCK-AI: keep sugar in sealed jars.'), 50); return 'queued'; },
          stop() {}, download: () => 'started', cancel() {}, remove() {} }; }, state);
      await ctx.addInitScript({ content: BRIDGE }); }
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500); return [ctx, p]; }
  async function chat(p) { await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(2000); }
  const ask = async (p, q) => { const n0 = await p.locator('#zChat .zmsg:not(.ztyping)').count(); await p.fill('#zIn', q); await p.press('#zIn', 'Enter');
    await p.waitForFunction((n) => document.querySelectorAll('#zChat .zmsg:not(.ztyping)').length >= n + 2 && !document.querySelector('#zChat .ztyping'), n0, { timeout: 20000 });
    return (await p.locator('#zChat .zmsg.zfrom').last().innerText()).trim(); };
  const Q = 'how many legs does a spider have';
  // 1) no bridge (browser edition): nothing new appears
  let [ctx, p] = await open(false); await chat(p); let r = await ask(p, Q);
  T(!/MOCK-AI|Double-check before acting/.test(r), 'browser: the chat answers as before, no phone AI', r);
  await ctx.close();
  // 2) with KELSON AI installed: an unsure question goes to it, labelled; a question the brain knows doesn't
  [ctx, p] = await open(true); await chat(p);
  const r0 = await ask(p, 'sales today'); let asked = await p.evaluate(() => window.__aiAsked.length);
  T(asked === 0, 'KELSON AI is not asked when the brain knows the answer', r0);
  r = await ask(p, Q); asked = await p.evaluate(() => window.__aiAsked);
  T(asked.length === 1 && /MOCK-AI/.test(r) && /Double-check before acting/.test(r) && !/KELSON AI/.test(r), 'unsure question → phone AI answers, with a check-first note and no AI name', r);
  T(asked[0] && /Never invent any other sale, stock, credit or money amount/.test(asked[0].system) && /STORE FACTS:\n/.test(asked[0].user), 'KELSON AI gets only the exact store facts the app computed, and may not invent others', asked[0]?.user);
  T(asked[0] && !/customer/i.test((asked[0].user.split('NOTES:')[0] || '')), 'store facts carry no customer names', asked[0]?.user);
  T(asked[0] && /Reply only in English/.test(asked[0].system), 'KELSON AI is told the reply language', asked[0]?.system?.slice(0, 120));
  // advice and feelings go to KELSON AI too, with KELSON's own answer as a note; numbers never do
  r = await ask(p, 'how do I collect utang from customers?'); asked = await p.evaluate(() => window.__aiAsked);
  T(asked.length === 2 && /MOCK-AI/.test(r) && /KELSON'S OWN ANSWER/.test(asked[1].user), 'advice question → KELSON AI, given the built-in answer', asked[1]?.user?.slice(-400));
  r = await ask(p, 'hi im sad'); asked = await p.evaluate(() => window.__aiAsked);
  T(asked.length === 3 && /sorry you're feeling|heavy/i.test(asked[2].user), '"hi im sad" → kind words handed to KELSON AI, not a plain greeting', asked[2]?.user?.slice(-300));
  r = await ask(p, 'best sellers'); asked = await p.evaluate(() => window.__aiAsked.length);
  T(asked === 3, 'store numbers stay with the built-in brain', r);
  await p.evaluate(() => localStorage.setItem('kw-zai', 'off'));
  r = await ask(p, 'how do I collect utang from customers?'); asked = await p.evaluate(() => window.__aiAsked.length);
  T(asked === 3 && !/MOCK-AI/.test(r), 'Settings switch off → advice answered by the built-in brain', r);
  await p.evaluate(() => localStorage.removeItem('kw-zai'));
  // a chat photo offers "Read the writing" and shows the text (nothing is saved)
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC', 'base64');
  await p.setInputFiles('#zGal', { name: 'page.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(1500);
  const chip = p.locator('#zChips .zchip', { hasText: 'Read the writing' }); T(await chip.count() === 1, 'chat photo → "Read the writing" chip');
  if (await chip.count()) { await chip.click(); await p.waitForTimeout(1200); r = (await p.locator('#zChat .zmsg.zfrom').last().innerText()).trim();
    T(/555 tuna adobo/.test(r) && !/Logbook/.test(r), 'the writing is shown as text, no logbook mention', r); }
  await ctx.close();
  // 3) Settings: the KELSON AI card (download offered when not installed)
  [ctx, p] = await open(true, 'none'); await p.goto('http://localhost:8765/phone-test.html#home-settings'); await p.waitForTimeout(2500);
  const card = p.locator('#phoneAiCard'); T(await card.count() === 1, 'Settings shows the KELSON AI card');
  if (await card.count()) T(/Download \(3\.4 GB/.test(await card.innerText()), 'the card offers the one-time 3.4 GB download', await card.innerText());
  await ctx.close();
  [ctx, p] = await open(false); await p.goto('http://localhost:8765/phone-test.html#home-settings'); await p.waitForTimeout(2500);
  T(await p.locator('#phoneAiCard').count() === 0, 'browser edition: no KELSON AI card'); await ctx.close();
  T(errs.length === 0, 'no page errors', errs.join(' | ')); console.log(fails ? 'SOME FAILED' : 'ALL PASS'); await b.close(); })();
