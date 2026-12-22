// Two web apps on one site (owner, 2026-12-23): app/ = the real KELSON, demo/ = KELSON Demo, never mixed (own storage); a computer opens in the
// desktop layout. Needs the gh-pages checkout served at http://127.0.0.1:8799/ with both built (build.py <gh>/app … and <gh>/demo … demo).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } }); const errs = []; let ok = 0, bad = 0;
  const t = (c, m) => { c ? ok++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
  const real = await ctx.newPage(); real.on('pageerror', (e) => errs.push('real ' + e.message));
  await real.goto('http://127.0.0.1:8799/app/'); await real.waitForTimeout(3500);
  await real.evaluate(() => localStorage.setItem('kw-test-mark', 'real'));
  t(await real.evaluate(() => !window.__kwDemoApp), 'real web app is the real edition');
  t(await real.evaluate(() => document.documentElement.dataset.layout + document.documentElement.classList.contains('realdesk')) === 'tablettrue', 'real web app opens in the real desktop (side menu) on a computer');
  const demo = await ctx.newPage(); demo.on('pageerror', (e) => errs.push('demo ' + e.message));
  await demo.goto('http://127.0.0.1:8799/demo/'); await demo.waitForTimeout(3500);
  t(await demo.evaluate(() => window.__kwDemoApp === true), 'demo web app is the Demo edition');
  t(await demo.evaluate(() => localStorage.getItem('kw-test-mark')) === null, 'demo does not see the real app storage');
  await demo.evaluate(() => localStorage.setItem('kw-test-mark', 'demo'));
  t(await real.evaluate(() => localStorage.getItem('kw-test-mark')) === 'real', 'real app keeps its own value');
  t(await demo.evaluate(() => localStorage.getItem('kw-test-mark')) === 'demo', 'demo keeps its own value');
  const dbs = await real.evaluate(async () => (await indexedDB.databases()).map((d) => d.name).sort());
  console.log('databases', dbs.join(','));
  t(dbs.some((n) => n.startsWith('demo-')) && dbs.some((n) => !n.startsWith('demo-')), 'separate databases');
  t(await demo.evaluate(() => document.documentElement.dataset.layout + document.documentElement.classList.contains('realdesk')) === 'tablettrue', 'demo opens in the real desktop (side menu)');
  const m = await (await ctx.request.get('http://127.0.0.1:8799/demo/manifest.webmanifest')).json(); t(m.name === 'KELSON Demo', 'demo installs as "KELSON Demo"');
  t(errs.length === 0, 'no page errors ' + errs.slice(0, 2).join(' | '));
  console.log(bad ? 'SOME FAILED' : 'ALL PASS', ok + '/' + (ok + bad)); await b.close(); })();
