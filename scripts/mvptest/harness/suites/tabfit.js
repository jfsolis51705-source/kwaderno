const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errors = [];
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  for (const [w, h, lay] of [[484, 589, 'tablet'], [1000, 590, 'tablet'], [1000, 590, 'tablet-land'], [700, 900, 'tablet'], [1440, 900, 'tablet-land']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await ctx.addInitScript((l) => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-layout', l); }, lay);
    const d = await ctx.newPage(); d.on('pageerror', (e) => errors.push(e.message));
    await d.goto('http://localhost:8765/phone-test.html#sell'); await d.waitForSelector('.tile'); await d.waitForTimeout(400);
    const r = await d.evaluate(() => { const ph = document.getElementById('phone').getBoundingClientRect(), t = document.querySelector('.tile'), k = getComputedStyle(document.documentElement).getPropertyValue('--tabk');
      return { framed: document.documentElement.classList.contains('framed-tab'), k: Number(k || 1).toFixed(2), tileW: Math.round(t.offsetWidth), cart: Math.round(document.querySelector('.cart.desktop')?.offsetWidth || 0), fits: ph.left >= -1 && ph.top >= -1 && ph.right <= innerWidth + 1 && ph.bottom <= innerHeight + 1, frameW: Math.round(ph.width), frameH: Math.round(ph.height) }; });
    check(`${w}x${h} ${lay}: product tiles ${r.tileW}px wide (layout px), frame ${r.frameW}x${r.frameH} on screen, scale ${r.k}`, r.tileW >= 110 && (r.framed ? r.fits : true) && true, JSON.stringify(r));
    await d.screenshot({ path: `${process.argv[2]}/tabfit-${w}x${h}-${lay}.png` }); await ctx.close();
  }
  console.log(`\n${fails ? fails + ' FAILED' : 'ALL PASSED'} · errors: ${errors.length ? errors.join('; ') : 'none'}`); await b.close(); })();
