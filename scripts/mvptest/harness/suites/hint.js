const { chromium, devices } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  for (const [name, opts, lay] of [['desktop', { viewport: { width: 1440, height: 900 } }, 'desktop']]) {
    const ctx = await b.newContext({ ...opts, deviceScaleFactor: 2 }); await ctx.addInitScript((l) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', l); }, lay);
    const d = await ctx.newPage(); await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile');
    const r = await d.evaluate(() => { const h1 = document.querySelector('.sell-head h1').getBoundingClientRect(), hi = document.querySelector('.sell-hint').getBoundingClientRect(); return { sameRow: hi.top < h1.bottom && hi.bottom > h1.top, right: hi.left > h1.right, wide: document.documentElement.scrollWidth > innerWidth }; });
    check(`${name}: hint sits on the right of the title`, r.sameRow && r.right && !r.wide, JSON.stringify(r));
    await d.screenshot({ path: `${process.argv[2]}/hint-${name}.png` }); await ctx.close();
  }
  console.log(fails ? 'FAILED' : 'ALL PASSED'); await b.close(); })();
