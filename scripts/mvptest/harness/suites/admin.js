const { chromium } = require('playwright');
const SP = process.argv[2]; const BASE = 'http://localhost:3000';
(async () => {
  const b = await chromium.launch(); const errors = [];
  for (const [w, h, name] of [[1440, 900, 'desktop'], [390, 844, 'phone']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(BASE + '/login'); await p.waitForLoadState('networkidle');
    await p.fill('#email', 'admin@kwaderno.ph'); await p.fill('#password', 'demo-tindahan'); await p.click('button[type=submit]');
    await p.waitForURL('**/admin'); await p.waitForSelector('text=Daily sales — all stores');
    await p.locator('svg[role=img] rect[tabindex="0"]').last().hover();
    await p.waitForSelector('[role=status]');
    await p.screenshot({ path: `${SP}/admin-${name}.png`, fullPage: true });
    await p.goto(BASE + '/admin/map'); await p.waitForSelector('.leaflet-interactive');
    console.log(name, 'map markers:', await p.locator('path.leaflet-interactive').count());
    await p.screenshot({ path: `${SP}/admin-map-${name}.png` });
    await p.goto(BASE + '/admin/stores'); await p.waitForSelector('h1:has-text("Stores")');
    console.log(name, 'overflow:', await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth));
    await ctx.close();
  }
  // a merchant cannot open /admin
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await p.goto(BASE + '/login'); await p.waitForLoadState('networkidle');
  await p.fill('#email', 'demo@kwaderno.ph'); await p.fill('#password', 'demo-tindahan'); await p.click('button[type=submit]'); await p.waitForURL('**/dashboard');
  const r = await p.goto(BASE + '/admin'); await p.waitForLoadState('networkidle');
  console.log('merchant /admin shows 404:', (await p.content()).includes('404') || r.status() === 404);
  console.log('errors:', errors.length ? errors : 'none');
  await b.close();
})().catch(e => { console.error(e.message.split('\n').slice(0, 6).join('\n')); process.exit(1); });
