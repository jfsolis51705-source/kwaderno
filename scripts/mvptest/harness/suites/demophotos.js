const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); window.__kwCloudStoreForTests = true; });
  await p.goto('http://localhost:8765/phone-test.html#sell'); await p.waitForTimeout(4000);
  const r = await p.evaluate(() => { const s = window.__store; const out = {}; for (const id of ['p001', 'p002', 'p012', 'p042', 'p035']) { const v = s.get('products/' + id) || s.get('stores/owner/products/' + id); out[id] = v ? { name: v.name, bc: v.barcodes, photo: v.photo?.url, credit: v.photo?.credit } : null; } return out; });
  console.log(JSON.stringify(r, null, 1)); console.log('imgs with credit:', await p.locator('img[title^="Photo: Open Food Facts"]').count(), 'errors', errs); await b.close(); })();
