// Ready orders are called out loud: by order number (default) or by the customer's first name, then what the order has.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => { window.__kwVoiceTest = true; }); // these checks are about the voice (off in the app for now)
  await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', 'desktop'); window.__said = [];
    Object.defineProperty(speechSynthesis, 'getVoices', { value: () => [{ name: 'en', lang: 'en-US' }] }); Object.defineProperty(speechSynthesis, 'speak', { value: (u) => window.__said.push([u.text, u.lang]) }); });
  const d = await ctx.newPage(); d.on('pageerror', (e) => errs.push(e.message)); d.setDefaultTimeout(10000);
  const setP = (o) => d.evaluate(async (x) => { const db = await window.claude.use('db'); const p = window.__store.get('store/profile') || {}; await db.doc('store/profile').set({ ...p, ...x }); }, o);
  const kitchen = () => d.evaluate(() => [...window.__store.entries()].filter(([k]) => /^kitchen\//.test(k)).map(([, v]) => v));
  async function sell(name) {
    await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile'); await d.waitForTimeout(400);
    await d.locator('.tile').nth(0).click(); await d.locator('.tile').nth(0).click(); await d.locator('.tile').nth(1).click(); await d.waitForTimeout(200);
    if (name != null) { T(await d.locator('#posCallName').isVisible(), 'name mode: POS asks a first name to call'); await d.fill('#posCallName', name); }
    const btn = d.locator('.cart.desktop button', { hasText: /^Charge/ }); await btn.scrollIntoViewIfNeeded(); await btn.click({ force: true }); await d.waitForTimeout(800);
    if (await d.locator('#dlg[open]').count()) await d.evaluate(() => document.getElementById('dlg').close());
    await d.goto('http://localhost:8765/phone-test.html#home-kitchen'); await d.waitForTimeout(800);
    await d.locator('.kcard button', { hasText: 'Start' }).last().click(); await d.waitForTimeout(500); await d.locator('.kcard button', { hasText: 'Done' }).last().click(); await d.waitForTimeout(1200);
    return d.evaluate(() => window.__said.slice(-1)[0] || ['', '']); }
  await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile'); await setP({ bizType: 'food-pay' }); await d.waitForTimeout(300);
  const names = await d.locator('.tile .n').evaluateAll((a) => a.slice(0, 2).map((x) => x.textContent));
  let [t] = await sell(null); console.log('said:', t);
  T(/^Order 1\. 2 /.test(t) && t.includes(names[0]) && t.includes('1 ' + names[1]) && /Ready for pick-up/.test(t), 'Done → says "Order 1. 2 …, 1 …. Ready for pick-up!"', t);
  T(await d.locator('.kcard.k-ready .kcall').count() === 1, 'ready card has 🔊 Call again');
  const n0 = await d.evaluate(() => window.__said.length); await d.locator('.kcall').click(); await d.waitForTimeout(900); T(await d.evaluate(() => window.__said.length) === n0 + 1, 'Call again repeats it');
  await d.locator('.kcard button', { hasText: 'Served' }).click(); await d.waitForTimeout(400);
  // Settings: the option is there for a food store
  await d.goto('http://localhost:8765/phone-test.html#home-settings'); await d.waitForTimeout(900);
  T(await d.locator('#callChk').isChecked() && await d.locator('#callBy button').count() === 2, 'Settings: "Call out orders" on, by number or name');
  await d.locator('#callBy button', { hasText: 'first name' }).click(); await d.locator('button', { hasText: /^Save$/ }).click(); await d.waitForTimeout(700);
  if (await d.locator('#dlg[open]').count()) { await d.locator('#dlg[open] button', { hasText: /No thanks/ }).click().catch(() => {}); }
  T((await d.evaluate(() => window.__store.get('store/profile'))).callBy === 'name', 'saved: call by name');
  [t] = await sell('Ana 0917 Santos'); console.log('said:', t);
  T(/^Order 2 for Ana Santos\./.test(t) && /Ready for pick-up/.test(t), 'by name: "Order 2 for Ana Santos. …" (numbers taken out)', t);
  T(/Ana/.test(await d.locator('.kcard.k-ready .kname').innerText()), 'kitchen card shows the name');
  await d.locator('.kcard.k-ready button', { hasText: 'Served' }).click(); await d.waitForTimeout(500);
  const k = await kitchen(); T(k.every((o) => o.status !== 'served' || !o.call), 'name erased once served', JSON.stringify(k.map((o) => [o.status, o.call])));
  T(!(await d.evaluate(() => [...window.__store.entries()].filter(([x]) => /^sales\//.test(x)).some(([, v]) => JSON.stringify(v).includes('Ana')))), 'the name is never kept in the sale');
  // off: nothing is said
  await setP({ callOut: false }); const n1 = await d.evaluate(() => window.__said.length); await sell(); T(await d.evaluate(() => window.__said.length) === n1, 'switched off: nothing is said');
  // "1-pc" was heard as "1 percent" (owner, 2026-12-20): pieces are said as pieces
  { const src = require('fs').readFileSync(require('path').join(process.env.ROOT || '.', 'demo/kwaderno-mvp.html'), 'utf8');
    const sayUnits = eval('(' + src.match(/const sayUnits = (\(t, lg = "en"\) => [^\n]+);/)[1] + ')');
    T(sayUnits('1-pc Fried Chicken with Rice') === '1 piece Fried Chicken with Rice' && sayUnits('2pcs Lumpia') === '2 pieces Lumpia' && sayUnits('1-pc Chicken', 'tl') === '1 piraso Chicken' && sayUnits('555 Tuna') === '555 Tuna',
      'pieces are said as "1 piece" / "2 pieces" (piraso in Tagalog), never "percent"', [sayUnits('1-pc Fried Chicken with Rice'), sayUnits('2pcs Lumpia')].join(' | ')); }
  T(!errs.length, 'no page errors', errs.join(' | ')); console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();
