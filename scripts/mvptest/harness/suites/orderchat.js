// 🛒 Order chat (owner, 2026-12-22: "a reply, customer can communicate with the POS app"): a live shop link takes the order itself,
// the buyer gets "Order #N" with its status and a chat; the store sees it in Online orders, answers, accepts, and loads it into the POS.
// KELSON online is faked here (same calls as migration 0015). Needs the gh-pages shop page on :8799.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const errors = []; let fails = 0;
  const check = (l, c, got = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${c ? '' : ' | got: ' + String(got).slice(0, 300)}`); if (!c) fails++; };
  // fake KELSON online
  const db = { shop: null, key: null, orders: [] };
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
  const api = (r) => { if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    const fn = r.request().url().split('/rpc/')[1].split('?')[0], a = r.request().postDataJSON() || {}; const ok = (j) => r.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: j === undefined ? '' : JSON.stringify(j) });
    const bad = (m) => r.fulfill({ status: 400, headers: cors, contentType: 'application/json', body: JSON.stringify({ message: m }) });
    const mine = () => a.p_key && a.p_key === db.key; const find = () => db.orders.find((o) => o.id === a.p_id);
    if (fn === 'kw_shop_publish_key') { db.shop = { slug: a.p_slug, cat: a.p_catalog }; db.key = a.p_key; return ok(a.p_slug); }
    if (fn === 'kw_shop_get') return db.shop && a.p_slug === db.shop.slug ? ok({ ...db.shop.cat, live: db.shop.slug }) : ok(null);
    if (fn === 'kw_shop_order') { const items = a.p_order.items.map(([n, q]) => { const p = db.shop.cat.p.find((x) => x[0] === n); return p ? [n, q, p[1]] : null; });
      if (items.some((x) => !x)) return bad('unknown_product'); const o = { id: '0000000' + (db.orders.length + 1) + '-0000-4000-8000-000000000000', tok: 'ab'.repeat(24), no: db.orders.length + 1, items, total: items.reduce((s, x) => s + x[1] * x[2], 0), name: a.p_order.name, how: a.p_order.how, addr: a.p_order.addr, note: a.p_order.note, status: 'new', at: new Date().toISOString(), msgs: [] };
      db.orders.push(o); return ok({ no: o.no, total: o.total, id: o.id, tok: o.tok }); }
    if (fn === 'kw_shop_track') { const o = find(); return o && a.p_tok === o.tok ? ok(o) : ok(null); }
    if (fn === 'kw_shop_buyer_say') { const o = find(); if (!o || a.p_tok !== o.tok) return bad('no_order'); o.msgs.push({ by: 'buyer', t: a.p_text, at: new Date().toISOString() }); return ok(); }
    if (fn === 'kw_shop_inbox') return ok(mine() ? [...db.orders].reverse() : []);
    if (fn === 'kw_shop_reply') { const o = find(); if (!o || !mine()) return bad('no_order'); o.msgs.push({ by: 'store', t: a.p_text, at: new Date().toISOString() }); return ok(); }
    if (fn === 'kw_shop_status') { const o = find(); if (!o || !mine()) return bad('no_order'); o.status = a.p_status; return ok(); }
    return bad('unknown'); };
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem('kw-layout', 'desktop'); localStorage.setItem('kw-autospeak', '0'); localStorage.setItem('kw-lang', 'en'); localStorage.setItem('kw-shop-beta', '1'); localStorage.setItem('kw-welcome-seen', '1'); localStorage.setItem('kw-shop-url', 'http://localhost:8765/'); window.__kwCloudStoreForTests = true; });
  await ctx.route('https://njzuhthfvlaapzgzosbu.supabase.co/rest/v1/rpc/**', api);
  const m = await ctx.newPage(); m.on('pageerror', (e) => errors.push('app: ' + e.message)); m.setDefaultTimeout(10000);
  await m.goto('http://localhost:8765/merchant-test.html'); await m.waitForSelector('#su-name');
  await m.fill('#su-name', 'Tindahan Test'); await m.fill('#su-city', 'Quezon City'); await m.check('#su-consent'); await m.selectOption('#bdMonth', '03').catch(() => {}); await m.selectOption('#bdDay', '21').catch(() => {}); await m.click('button[type=submit]'); await m.waitForSelector('.hero');
  await m.evaluate(async () => { const db = await window.claude.use('db'); await db.doc('stores/merchant1/products/c1').set({ name: 'Kape 3-in-1', category: 'Drinks', price: 1000, cost: 700, unit: 'pc', reorder: 0 }); });
  await m.goto('http://localhost:8765/merchant-test.html#home-shop'); await m.waitForSelector('#shopMake');
  await m.locator('label:has-text("Show only items") input').uncheck(); await m.fill('#shop-wa', '639170000000'); await m.check('#shopTerms'); await m.click('#shopMake');
  await m.waitForFunction(() => /:8765\/[a-z0-9-]+$/.test(document.querySelector('#shopLink')?.value || ''), null, { timeout: 10000 }).catch(() => {});
  check('the store made a live short link (store key)', !!db.shop && /^[a-f0-9]{64}$/.test(db.key || ''), JSON.stringify(db.shop || {}).slice(0, 100));
  // the customer orders on the shop page
  const s = await ctx.newPage(); s.on('pageerror', (e) => errors.push('shop: ' + e.message)); s.setDefaultTimeout(10000);
  await s.goto('http://localhost:8799/shop.html?' + db.shop.slug); await s.waitForSelector('#plist .p');
  await s.locator('#plist .p button.primary').first().click(); await s.locator('#plist .p button').last().click(); await s.click('#orderBtn');
  await s.fill('#dbody input[placeholder]', 'Ana');
  check('a live shop shows "✅ Place order" first, chat links below', await s.locator('#placeOrder').isVisible() && /Or send it by chat/.test(await s.locator('#dbody').innerText()));
  await s.click('#placeOrder'); await s.waitForSelector('#ocStatus');
  check('the order goes to the store: Order #1, 2 × Kape 3-in-1, ₱20', db.orders.length === 1 && db.orders[0].items[0][1] === 2 && db.orders[0].total === 2000 && /#1 · Sent/.test(await s.locator('#ocStatus').innerText()), JSON.stringify(db.orders[0] || {}).slice(0, 200));
  await s.fill('#ocIn', 'Pwede po ba kunin ng 5pm?'); await s.click('#ocSend'); await s.waitForTimeout(500);
  check('the buyer\'s message is in the order chat', db.orders[0].msgs.length === 1 && /You/.test(await s.locator('#ocMsgs').innerText()));
  // the store sees it
  await m.bringToFront(); await m.waitForFunction(() => /#1/.test(document.querySelector('#ordersCard')?.innerText || ''), null, { timeout: 12000 }).catch(() => {});
  const card = await m.locator('#ordersCard').innerText().catch(() => '');
  check('Online orders on the shop screen lists #1 · Ana · ₱20.00 · 💬 New', /#1/.test(card) && /Ana/.test(card) && /20\.00/.test(card) && /💬/.test(card) && /New/.test(card), card);
  await m.locator('#ordersCard [data-oc]').first().click(); await m.waitForSelector('#ocStoreMsgs');
  check('the order opens with the items and the buyer\'s message', /2 × Kape 3-in-1/.test(await m.locator('#dlgBody').innerText()) && /5pm/.test(await m.locator('#ocStoreMsgs').innerText()));
  await m.fill('#ocReply', 'Opo, ready po ng 5pm.'); await m.click('#ocSend'); await m.waitForTimeout(600);
  check('the store\'s reply goes into the same chat', db.orders[0].msgs.length === 2 && db.orders[0].msgs[1].by === 'store');
  await m.click('#ocAccept'); await m.waitForTimeout(600);
  check('✅ Accept sets the order to accepted', db.orders[0].status === 'seen');
  // the buyer sees the reply and the status by itself
  await s.waitForFunction(() => /ready po ng 5pm/.test(document.querySelector('#ocMsgs')?.innerText || '') && /Accepted/.test(document.querySelector('#ocStatus')?.innerText || ''), null, { timeout: 9000 }).catch(() => {});
  check('the buyer sees the store\'s reply and "Accepted" without reloading', /ready po ng 5pm/.test(await s.locator('#ocMsgs').innerText()) && /Accepted/.test(await s.locator('#ocStatus').innerText()), await s.locator('#ocStatus').innerText());
  // into the POS
  await m.locator('#ocStoreMsgs').waitFor(); await m.click('#ocLoadPos'); await m.waitForTimeout(800);
  const cartTxt = await m.locator('body').innerText();
  check('💵 Load into POS puts the order in the sale', /Kape 3-in-1/.test(cartTxt) && /20\.00/.test(cartTxt));
  // the buyer comes back later: My orders
  await s.goto('http://localhost:8799/shop.html?' + db.shop.slug); await s.waitForSelector('#mineBtn');
  check('the buyer can find the order again: 📦 My orders (1)', /My orders \(1\)/.test(await s.locator('#mineBtn').innerText()));
  await s.click('#mineBtn'); await s.locator('#dbody button').first().click(); await s.waitForSelector('#ocStatus');
  check('…and open its chat again', /5pm/.test(await s.locator('#ocMsgs').innerText()));
  check('another browser without the order token sees nothing', await s.evaluate(async (id) => { const r = await fetch('https://njzuhthfvlaapzgzosbu.supabase.co/rest/v1/rpc/kw_shop_track', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ p_id: id, p_tok: 'cd'.repeat(24) }) }); return (await r.text()) === 'null'; }, db.orders[0].id));
  // phone width
  await s.setViewportSize({ width: 375, height: 812 });
  check('order chat fits a phone (no sideways scroll)', await s.evaluate(() => document.documentElement.scrollWidth <= 376));
  check('no page errors', !errors.length, errors.join(' | '));
  await b.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
})();
