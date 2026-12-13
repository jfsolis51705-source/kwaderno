// Logbook "Read the whole page": KELSON AI is the reader automatically. No warning box after a read; when KELSON AI isn't
// set up yet, a one-time setup takes its place (phone download on Wi-Fi by itself, or the online reading key on phones that
// can't run it, or the switch in the web app). Fakes: window.kwAI (phone app), window.kwOnlineKey, and the "sample" reader.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const DIR = process.argv[2] || '.', IMG = path.join(DIR, 'fake-receipt.png'), URL = 'http://localhost:8765/phone-test.html#home-logbook';
  const page = async (opt) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((o) => {
      localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-zvoice', '0'); localStorage.setItem('kw-scanai-ok', '1');
      if (o.scanai) localStorage.setItem('kw-scanai', o.scanai); if (o.auto) localStorage.setItem('kw-ai-auto', o.auto);
      window.__dl = []; window.__key = !!o.key;
      if (o.phone) window.kwAI = { status: () => ({ capable: o.phone.capable, state: o.phone.state, size: 3398849280, got: 0, total: 0, ramGB: o.phone.ram }),
        ready: () => o.phone.state === 'ready', capable: () => o.phone.capable, download(x) { window.__dl.push(x); return 'downloading'; }, cancel() {}, remove() {}, on: () => () => {}, ask: async () => 'NONE' };
      if (o.okey) window.kwOnlineKey = { has: async () => window.__key, set: async () => { window.__key = true; }, test: async () => true, remove: async () => { window.__key = false; }, model: () => 'm' };
      // "sample" (KELSON AI online) is there only with a key (phone app) or always (web app, o.web)
      const smp = Object.assign(async () => ({ text: '' }), { json: async () => ({ text: '9 Spanish Style Sardines\n8 Tuna Adobo' }), limits: async () => ({ images: true }) });
      let real; Object.defineProperty(window, 'claude', { configurable: true, get: () => real, set: (v) => { const u = v.use; real = { ...v, use: async (n) => n === 'sample' ? (o.web || window.__key ? smp : null) : u(n) }; } });
    }, opt);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.goto(URL); await p.waitForTimeout(2500); return p;
  };
  const txt = (p, s) => p.textContent(s).catch(() => '');

  // 1. phone app, a phone that can run it, not downloaded: starts the download by itself on Wi-Fi only
  let p = await page({ phone: { capable: true, state: 'none', ram: 8 } });
  T(await p.isVisible('#lbAiSetup'), '1: one-time setup shown');
  T(await p.evaluate(() => window.__dl.length >= 1 && window.__dl.every((x) => x === false)), '1: download started by itself, Wi-Fi only', await p.evaluate(() => JSON.stringify(window.__dl)));
  await p.close();
  // 1b. the owner paused or removed it: no download by itself
  p = await page({ phone: { capable: true, state: 'none', ram: 8 }, auto: 'off' });
  T(await p.evaluate(() => window.__dl.length === 0), '1b: paused by the owner: no download by itself');
  await p.close();

  // 2. phone app, a phone that can't run it: the online key, once; then KELSON AI reads by itself
  p = await page({ phone: { capable: false, state: 'none', ram: 4 }, okey: true });
  T(await p.isVisible('#lbAiSetup #onlineKeyCard'), '2: setup shows the online reading key card');
  T(/6 GB RAM; this one has 4 GB/.test(await txt(p, '#lbAiSetup')), '2: says why (RAM)', await txt(p, '#lbAiSetup'));
  T(await p.evaluate(() => window.__dl.length === 0), '2: no download on a phone that cannot run it');
  await p.fill('#okKey', 'test-key-not-real'); await p.click('#okSave'); await p.waitForTimeout(1500);
  T(/KELSON AI reads it/.test(await txt(p, '#lbFullWho')), '2: after saving the key: "KELSON AI reads it"', await txt(p, '#lbFullCard'));
  T(!(await p.isVisible('#lbAiSetup')), '2: setup gone after the key is saved');
  const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 8000 }).catch(() => null), p.click('#lbFullCard button:not(.primary)')]);
  if (fc) await fc.setFiles(IMG); await p.waitForSelector('#lbFull', { timeout: 30000 }).catch(() => {});
  T((await p.inputValue('#lbFull').catch(() => '')).includes('Tuna Adobo'), '2: page read by KELSON AI');
  T(/Read by KELSON AI/.test(await txt(p, '.view')), '2: labelled "Read by KELSON AI"');
  T(!(await p.isVisible('#lbFullWeak')), '2: no warning box');
  await p.close();

  // 3. phone app with KELSON AI downloaded: reads on the phone, nothing to set up
  p = await page({ phone: { capable: true, state: 'ready', ram: 8 } });
  T(/on this phone reads it/.test(await txt(p, '#lbFullWho')) && !(await p.isVisible('#lbAiSetup')), '3: downloaded: "KELSON AI on this phone reads it", no setup');
  await p.close();

  // 4. web app with KELSON AI reading switched off: one button turns it on for good
  p = await page({ web: true, scanai: 'off' });
  T(await p.isVisible('#lbAiOn'), '4: web app, switched off: "Turn on KELSON AI" button');
  await p.click('#lbAiOn'); await p.waitForTimeout(1200);
  T(/KELSON AI reads it/.test(await txt(p, '#lbFullWho')), '4: turned on: "KELSON AI reads it"', await txt(p, '#lbFullCard'));
  T(await p.evaluate(() => localStorage.getItem('kw-scanai') === 'on'), '4: remembered');
  await p.close();

  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
