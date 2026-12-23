// The chat (owner, 2026-12-22: "Make it full screen and save conversation, can write 1 paragraph", then "full update what KELSON app can
// do in the chat … smart Gemma 4"): the chat fills the screen, the box grows for a paragraph (phone: Enter = new line, send with the
// button; computer: Enter sends, Shift+Enter = new line), the conversation is kept on this phone after a reload (text only), a full log
// out clears it, "what can you do?" lists what KELSON can do, and KELSON AI (Gemma 4, a fake here) gets the app guide for how-to questions.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); window.__asked = [];
    window.KelsonAI = { status: () => JSON.stringify({ capable: true, state: 'ready' }), hears: () => true,
      generate: (id, img, system, user) => { window.__asked.push({ system, user }); setTimeout(() => window.__kwAIev('done', id, 'Go to Branches and tap + Branch, then pick the kind.'), 60); return 'queued'; }, stop() {}, download: () => 'ready', cancel() {}, remove() {} }; });
  await ctx.addInitScript({ content: BRIDGE });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  const openChat = async () => { await p.locator('#zodiacBtn').click(); await p.waitForTimeout(800);
    if (await p.locator('#zSaveBd').count()) { await p.selectOption('#bdMonth', '08'); await p.selectOption('#bdDay', '05'); await p.locator('#zSaveBd').click(); await p.waitForTimeout(1500); }
    await p.waitForTimeout(1200); };
  await p.goto('http://localhost:8765/phone-test.html#home'); await p.waitForTimeout(2500); await openChat();
  const box = await p.evaluate(() => { const r = document.getElementById('dlg').getBoundingClientRect(), l = document.getElementById('zLog').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top), log: Math.round(l.height) }; });
  T(box.w === 390 && box.h === 844 && box.x === 0 && box.y === 0 && box.log > 450, 'the chat fills the whole phone screen and the messages get the room', JSON.stringify(box));
  // the answer chips under the chat keep their full height even with a long conversation (owner's screenshot 2026-12-23: only their top border showed)
  const chipH = await p.evaluate(async () => { const log = document.getElementById('zLog'); for (let i = 0; i < 60; i++) { const d = document.createElement('div'); d.className = 'zmsg'; d.textContent = 'filler message ' + i; log.append(d); }
    await new Promise((r) => setTimeout(r, 300)); const cs = [...document.querySelectorAll('#zChips .zchip')]; return { n: cs.length, min: Math.min(...cs.map((c) => Math.round(c.getBoundingClientRect().height))), box: Math.round(document.getElementById('zChips').getBoundingClientRect().height) }; });
  T(chipH.n > 0 && chipH.min >= 26 && chipH.box >= 26, 'answer chips stay fully visible under a long conversation', JSON.stringify(chipH));
  await p.evaluate(() => document.querySelectorAll('#zLog .zmsg').forEach((d) => /^filler message/.test(d.textContent) && d.remove()));
  // a paragraph: Shift+Enter makes a new line on a computer, the box grows, Enter sends
  const inp = p.locator('#zIn'); await inp.click(); await inp.type('First line of my note.'); await p.keyboard.down('Shift'); await p.keyboard.press('Enter'); await p.keyboard.up('Shift');
  await inp.type('Second line, still the same message. Third thought here to make it long enough to wrap again and again on a phone.');
  const g = await p.evaluate(() => { const t = document.getElementById('zIn'); return { tag: t.tagName, nl: t.value.includes('\n'), h: t.getBoundingClientRect().height }; });
  T(g.tag === 'TEXTAREA' && g.nl && g.h > 50, 'the box takes a paragraph (new lines) and grows as you write', JSON.stringify(g));
  await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
  const sent = await p.evaluate(() => ({ v: document.getElementById('zIn').value, me: [...document.querySelectorAll('#zLog .zme, #zLog .zright')].map((x) => x.textContent).join(' | ') }));
  T(sent.v === '' && /First line/.test(sent.me) && /Second line/.test(sent.me), 'Enter sends the whole paragraph as one message', JSON.stringify(sent).slice(0, 300));
  // what KELSON can do
  await inp.fill('what can you do?'); await p.keyboard.press('Enter'); await p.waitForTimeout(2500);
  const can = await p.evaluate(() => document.getElementById('zLog').textContent);
  T(/Here's what KELSON can do/.test(can) && /POS/.test(can) && /Branches/.test(can) && /Kitchen/.test(can) && /voice assistant/.test(can), '"what can you do?" lists what KELSON can do', can.slice(-400));
  // smart answers: KELSON AI on the phone gets the app guide with a how-to question
  await inp.fill('how do I add a coffee shop branch?'); await p.keyboard.press('Enter'); await p.waitForTimeout(4000);
  const q = await p.evaluate(() => window.__asked.map((a) => a.user).join('\n---\n'));
  T(/ABOUT THE KELSON APP/.test(q) && /Branches: main store/.test(q), 'KELSON AI is handed the app guide with a how-to question (says where to tap)', q.slice(0, 300));
  // kept after a reload
  await p.reload(); await p.waitForTimeout(2500); await openChat();
  const kept = await p.evaluate(() => ({ log: document.getElementById('zLog').textContent, raw: localStorage.getItem('kw-zchat:me') || '' }));
  T(/First line of my note/.test(kept.log) && /what can you do/.test(kept.log), 'the conversation is still there after closing and reopening the app', kept.log.slice(0, 200));
  T(!/data:image/.test(kept.raw), 'only text is kept on the phone (no photos)');
  // phone keyboard: Enter makes a new line
  const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx2.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); });
  const q2 = await ctx2.newPage(); await q2.goto('http://localhost:8765/phone-test.html#home'); await q2.waitForTimeout(2500); await q2.locator('#zodiacBtn').click(); await q2.waitForTimeout(900);
  if (await q2.locator('#zSaveBd').count()) { await q2.selectOption('#bdMonth', '08'); await q2.selectOption('#bdDay', '05'); await q2.locator('#zSaveBd').click(); await q2.waitForTimeout(1500); }
  await q2.waitForTimeout(1000); await q2.locator('#zIn').tap(); await q2.keyboard.type('line one'); await q2.keyboard.press('Enter'); await q2.keyboard.type('line two');
  const v2 = await q2.evaluate(() => document.getElementById('zIn').value);
  T(v2 === 'line one\nline two', "on a phone, the keyboard's Enter makes a new line (send with the button)", JSON.stringify(v2));
  await ctx2.close();
  T(!errs.length, 'no page errors', errs.join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0); })();
