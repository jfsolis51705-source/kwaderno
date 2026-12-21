// Restore a backup from another device (e.g. the claude.ai preview) onto a phone that already has its own store:
// the backup becomes the main store and the phone's own store is kept, untouched, as the next branch.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); let fails = 0; const errs = []; const T = (c, m, g = '') => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' | ' + String(g).slice(0, 300))); if (!c) fails++; };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { sessionStorage.setItem('kw-device-test', '1'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-zvoice', '0'); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(10000);
  const idb = () => p.evaluate(() => new Promise((res) => { const r = indexedDB.open('kwaderno-store', 1); r.onsuccess = () => { const out = {}; const c = r.result.transaction('docs').objectStore('docs').openCursor();
    c.onsuccess = () => { const x = c.result; if (x) { out[x.key] = x.value; x.continue(); } else res(out); }; }; }));
  await p.goto('http://localhost:8765/phone-test.html#home-settings'); await p.waitForTimeout(5000);
  let db = await idb(); const keys = Object.keys(db);
  const pk = keys.filter((k) => /(^|\/)products\/[^/]+$/.test(k) && !/branches\//.test(k)); const root = pk[0] ? pk[0].replace(/products\/[^/]+$/, '') : '';
  T(pk.length > 0, 'this phone has its own products before the restore', keys.length);
  const before = pk.length, sales0 = keys.filter((k) => k.startsWith(root + 'sales/')).length;
  const backup = { app: 'kwaderno', v: 1, at: new Date().toISOString(), store: 'Preview store', docs: [
    ['store/profile', { name: 'Preview store', bizType: 'retail' }],
    ['products/pv1', { name: 'Preview Sardines 155g', category: 'Canned goods', price: 4200, cost: 3500, unit: 'pc', reorder: 3 }],
    ['products/pv2', { name: 'Preview Tuna 155g', category: 'Canned goods', price: 3600, cost: 3000, unit: 'pc', reorder: 3 }],
    ['moves/pm1', { productId: 'pv1', kind: 'stock_in', qty: 11, at: new Date().toISOString() }] ] };
  await p.setInputFiles('#restoreFile', { name: 'kwaderno-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.locator('#dlg button', { hasText: 'Restore' }).click();
  await p.locator('#dlg button', { hasText: 'Make it a branch' }).click(); await p.waitForTimeout(2500);
  db = await idb(); const k2 = Object.keys(db);
  const mainP = k2.filter((k) => k.startsWith(root + 'products/')).map((k) => db[k].name);
  T(mainP.length === 2 && mainP.every((n) => /^Preview/.test(n)), 'main store now holds only the backup\'s products', mainP.join(', '));
  T(db[root + 'store/profile']?.name === 'Preview store', 'main store takes the backup\'s name', db[root + 'store/profile']?.name);
  const list = db[root + 'store/branches']?.list || [], br = list.find((x) => x.fromPhone);
  T(!!br && /^Branch 2 · /.test(br.name), 'this phone\'s old store is listed as Branch 2', JSON.stringify(list));
  const bp = br ? k2.filter((k) => k.startsWith(root + `branches/${br.id}/products/`)).length : 0, bs = br ? k2.filter((k) => k.startsWith(root + `branches/${br.id}/sales/`)).length : 0;
  T(bp === before && bs === sales0, 'all of the phone\'s products and sales moved into Branch 2', `${bp}/${before} products, ${bs}/${sales0} sales`);
  T(br && db[root + `branches/${br.id}/store/profile`]?.name === br.name, 'Branch 2 has its own profile');
  await p.goto('http://localhost:8765/phone-test.html#home-branches'); await p.waitForTimeout(2000);
  const rows = await p.locator('tbody tr').allInnerTexts();
  T(rows.length === 2 && rows.some((r) => /Branch 2/.test(r)), 'Branches screen shows the main store and Branch 2', rows.join(' || '));
  T(!errs.length, 'no page errors', errs.join(' | '));
  console.log(fails ? `FAILED (${fails})` : 'ALL PASSED'); await b.close(); process.exit(fails ? 1 : 0); })();
