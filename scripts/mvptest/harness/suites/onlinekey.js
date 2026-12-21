// KELSON AI online reading card (offline edition / Android app): shown only when the phone app's shim offers
// window.kwOnlineKey; saves, tests and removes the owner's key; names no vendor; the browser app shows no card.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  async function open(withKey) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); });
    if (withKey) await ctx.addInitScript(() => { let key = null; window.__okCalls = [];
      window.kwOnlineKey = { has: async () => !!key, model: (m) => (m ? m : 'reader-1'),
        set: async (k) => { window.__okCalls.push('set'); if (!/^GOOD/.test(k)) throw Object.assign(new Error('bad'), { code: 'bad_key' }); key = k; return true; },
        test: async () => { window.__okCalls.push('test'); return true; }, remove: async () => { key = null; return true; } }; });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/phone-test.html#home-settings'); await p.waitForTimeout(2500); return [ctx, p]; }
  let [ctx, p] = await open(false);
  T(!(await p.$('#onlineKeyCard')), 'browser app: no online key card'); await ctx.close();
  [ctx, p] = await open(true);
  const card = await p.$('#onlineKeyCard'); T(!!card, 'phone app: card shown');
  const txt = card ? await card.innerText() : ''; T(!/gemini|google|claude|anthropic|openai/i.test(txt), 'card names no AI vendor', txt);
  T(/Free key/i.test(txt) && /paid key/i.test(txt), 'free-key warning shown');
  T((await p.getAttribute('#okKey', 'type')) === 'password', 'key field is hidden text');
  await p.fill('#okKey', 'nope-key'); await p.click('#okSave'); await p.waitForTimeout(400);
  T(/didn't work/.test(await p.textContent('#okMsg')), 'bad key: clear message', await p.textContent('#okMsg'));
  T((await p.inputValue('#okKey')) === '', 'field cleared after try');
  await p.fill('#okKey', 'GOOD-key-123'); await p.click('#okSave'); await p.waitForTimeout(600);
  T(/Saved/.test(await p.textContent('#okMsg')) && !!(await p.$('#okRemove')), 'good key: saved, shows On');
  T(await p.evaluate(() => localStorage.getItem('kw-scanai') === 'on'), 'scan reading switched on');
  await p.click('#okTest'); await p.waitForTimeout(300); T(/Works/.test(await p.textContent('#okMsg')), 'test button');
  await p.click('#okRemove'); await p.waitForTimeout(400); T(!!(await p.$('#okKey')) && /removed/i.test(await p.textContent('#okMsg')), 'remove key');
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
