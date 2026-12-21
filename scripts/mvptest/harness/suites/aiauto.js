// KELSON AI downloads by itself (owner's request, 2026-12-15): right after the Android app opens (no need to open Settings or
// Text Scan), on Wi-Fi only (the phone refuses mobile data), once, resuming where it stopped. Pause in Settings turns it off.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const BRIDGE = fs.readFileSync(path.join(process.env.ROOT || path.join(__dirname, '../../../..'), 'scripts/offline-edition/ai-bridge.js'), 'utf8');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const run = async (opt) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript((o) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); if (o.off) localStorage.setItem('kw-ai-auto', 'off'); window.__dl = [];
      let state = o.state || 'none';
      window.KelsonAI = { status: () => JSON.stringify({ capable: o.capable !== false, canTry: o.capable !== false, state, size: 3398849280, got: 0, total: 3398849280, ramGB: 8, err: '', metered: !!o.metered }),
        generate: () => 'queued', stop() {}, cancel() { state = 'none'; }, remove() {},
        download: (allowData) => { window.__dl.push(allowData); if (o.metered && !allowData) return 'metered'; state = 'downloading'; return 'downloading'; } }; }, opt);
    await ctx.addInitScript({ content: BRIDGE });
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/phone-test.html#home'); await p.evaluate(() => { window.__toasts = []; const t = document.getElementById('toast'); if (t) new MutationObserver(() => window.__toasts.push(t.textContent)).observe(t, { childList: true, characterData: true, subtree: true }); });
    await p.waitForTimeout(11000);
    const r = { dl: await p.evaluate(() => window.__dl), body: await p.evaluate(() => window.__toasts.join(' | ')) }; await ctx.close(); return r; };
  let r = await run({});
  T(r.dl.length === 1 && r.dl[0] === false, 'starts by itself about 8 s after the app opens, Wi-Fi only (no mobile data)', JSON.stringify(r.dl));
  T(/Getting KELSON AI on Wi-Fi \(3\.4 GB, only once\)/.test(r.body), 'tells the owner once: size, only once, where to pause');
  r = await run({ metered: true });
  T(r.dl.length >= 1 && r.dl.every((x) => x === false) && !/Getting KELSON AI/.test(r.body), 'on mobile data: asks the phone for Wi-Fi only, nothing starts, no message', JSON.stringify(r.dl));
  r = await run({ off: true });
  T(r.dl.length === 0, 'after Pause (kw-ai-auto off) it never starts by itself', JSON.stringify(r.dl));
  r = await run({ state: 'ready' });
  T(r.dl.length === 0, 'already downloaded: nothing to do');
  r = await run({ capable: false });
  T(r.dl.length === 0, 'a phone too small for it: never starts');
  T(errs.length === 0, 'no page errors', errs.join(' | '));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0);
})();
