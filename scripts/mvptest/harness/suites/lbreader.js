// Logbook photo screen: in the phone app (window.kwAI) the page is read here in the app (KELSON AI path), with the
// KELSON AI download offered right there and a photo guide; the browser keeps the scanner link. No online-reading
// notice where no online reader exists (phone app without the owner's key).
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  async function open(state) { const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-zvoice', '0'); });
    if (state) await ctx.addInitScript((st) => { window.__dl = 0; const subs = new Set();
      window.kwAI = { status: () => ({ capable: st !== 'weak', state: st === 'weak' ? 'none' : st, size: 3398849280, got: 1e9, total: 3398849280, ramGB: 8 }), ready: () => st === 'ready', capable: () => st !== 'weak',
        download: () => { window.__dl++; return 'started'; }, cancel() {}, remove() {}, on: (f) => { subs.add(f); return () => subs.delete(f); }, ask: async () => 'NONE' }; }, state);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8765/phone-test.html#home-logbook'); await p.waitForTimeout(2500); return [ctx, p]; }
  const vis = async (p, sel) => !!(await p.$(sel)) && (await p.isVisible(sel));
  let [ctx, p] = await open(null);
  T(await vis(p, '#lbScanner'), 'browser: scanner link shown'); T(!(await p.$('#lbInApp')), 'browser: no in-app main buttons');
  T(!(await p.$('#rtGet')), 'browser: no KELSON AI download'); T(await vis(p, '#rtGuide'), 'browser: photo guide shown'); await ctx.close();
  [ctx, p] = await open('none');
  T(await vis(p, '#lbInApp'), 'phone app: take/choose photo here is the main action'); T(!(await vis(p, '#lbScanner')), 'phone app: scanner website link hidden');
  T(await vis(p, '#rtGet'), 'phone app: KELSON AI download offered on the scan screen');
  T(!/gemma|google|claude|anthropic/i.test(await p.textContent('#readerTip')), 'tip names no AI vendor/model');
  const before = await p.evaluate(() => window.__dl); await p.click('#rtGet'); T(await p.evaluate((n) => window.__dl === n + 1, before), 'download starts on the button (the app may also have started it by itself on Wi-Fi)'); await ctx.close();
  [ctx, p] = await open('downloading'); T(await vis(p, '#rtDl'), 'downloading: progress shown'); await ctx.close();
  [ctx, p] = await open('ready'); T(await vis(p, '#rtReady') && !(await p.$('#rtGet')), 'ready: says KELSON AI reads, no download button'); await ctx.close();
  [ctx, p] = await open('weak'); T(!(await p.$('#rtGet')) && await vis(p, '#rtGuide'), 'phone too small: no download, guide still shown'); await ctx.close();
  // phone app without the owner's key: claude.use exists but has no reader → no online notice, straight to the phone reader
  [ctx, p] = await open('none');
  await p.evaluate(() => { localStorage.removeItem('kw-scanai-ok'); localStorage.setItem('kw-scanai', 'on'); const u = window.claude?.use; window.claude = { use: async (n) => (n === 'sample' ? null : u ? u(n) : null) }; });
  const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null), p.click('#lbInApp button.primary').catch(() => {})]);
  if (fc) await fc.setFiles(require('path').join(process.argv[2] || '.', 'fake-receipt.png'));
  await p.waitForTimeout(2500);
  T(!!fc && !!(await p.$('#lbProg, #lbAiNote, .view')) && (await p.evaluate(() => /Preparing the photo|Reading|Loading the reader|Check/i.test(document.body.innerText))), 'photo taken: the phone reader starts', fc ? '' : 'no file chooser');
  T(!(await p.$('#scanAiYes')), 'no online-reading notice without an online reader');
  await ctx.close();
  T(!errs.length, 'no page errors', errs.join(' / '));
  await b.close(); console.log(fails ? `FAILED ${fails}` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
