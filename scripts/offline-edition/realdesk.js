// Real desktop (owner, 2026-12-23: "thats the sample of desktop view of mvp now make it real desktop"): KELSON installed on a computer opens the
// MVP's tablet-landscape side-menu layout filling the window (no tablet frame, no view switcher); a phone stays the phone layout. Needs gh-pages on :8799.
const { chromium } = require("playwright"); const os = require("os"), path = require("path");
let fail = 0; const T = (c, m, x) => { console.log((c ? "PASS " : "FAIL ") + m + (c || x === undefined ? "" : "  → " + x)); if (!c) fail++; };
(async () => {
  const b = await chromium.launch();
  const open = async (vw, vh, saved) => { const errs = []; const ctx = await b.newContext({ viewport: { width: vw, height: vh } });
    await ctx.addInitScript((saved) => { localStorage.setItem("kw-lang", "en"); localStorage.setItem("kw-welcome-seen", "1"); localStorage.setItem("kw-country-ok", "1"); window.KelsonApp = { edition: () => "demo" };
      if (saved) localStorage.setItem("kw-layout", saved);
      localStorage.setItem("kelson-hub-session", JSON.stringify({ access: "x", refresh: "y", exp: Date.now() + 3600e3, email: "owner@example.com", uid: "u1", admin: false, stores: [] })); }, saved);
    await ctx.route(/supabase\.co/, (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); await p.goto("http://127.0.0.1:8799/app/index.html"); await p.waitForTimeout(4000);
    if (await p.locator("#su-name").count()) { await p.check("#su-consent").catch(() => {}); await p.selectOption("#bdMonth", "03").catch(() => {}); await p.selectOption("#bdDay", "21").catch(() => {}); await p.click("button[type=submit]"); }
    await p.waitForFunction(() => /4 branches/.test(document.body.innerText) || localStorage.getItem("kw-demoapp-auto") === "1", null, { timeout: 90000 }).catch(() => {});
    await p.goto("http://127.0.0.1:8799/app/index.html#home"); await p.waitForTimeout(2500);
    if (await p.locator("#lock input").count()) { await p.locator("#lock input").first().fill("2580"); await p.keyboard.press("Enter"); await p.waitForTimeout(1000); }
    await p.keyboard.press("Escape").catch(() => {}); await p.waitForTimeout(500);
    const st = () => p.evaluate(() => { const r = document.documentElement, nav = document.querySelector("nav#bottom"), nb = nav && nav.getBoundingClientRect();
      return { layout: r.dataset.layout, land: r.classList.contains("landscape"), desk: r.classList.contains("realdesk"), framed: r.classList.contains("framed-tab") || r.classList.contains("framed"),
        toggle: !document.querySelector("#layoutToggle").hidden, navLeft: nb ? Math.round(nb.left) : -1, navH: nb ? Math.round(nb.height) : 0, sw: document.documentElement.scrollWidth, vw: innerWidth }; });
    return { p, ctx, errs, st };
  };
  const d = await open(1366, 768, "phone"); let s = await d.st();
  T(s.layout === "tablet" && s.land && s.desk && !s.framed, "computer: side-menu layout (tablet landscape), filling the window, no frame", JSON.stringify(s));
  T(s.navLeft <= 2 && s.navH >= 700, "…the side menu runs down the left edge, full height", JSON.stringify(s));
  T(!s.toggle, "…no view switcher in the installed app (even with an old 'phone' choice saved)");
  T(s.sw <= s.vw + 1, "…no sideways scrolling", s.sw + " > " + s.vw);
  await d.p.screenshot({ path: path.join(os.tmpdir(), "realdesk-home.png") });
  await d.p.goto("http://127.0.0.1:8799/app/index.html#sell"); await d.p.waitForTimeout(2500); await d.p.keyboard.press("Escape").catch(() => {}); await d.p.waitForTimeout(600);
  await d.p.screenshot({ path: path.join(os.tmpdir(), "realdesk-pos.png") }); s = await d.st();
  T(s.sw <= s.vw + 1, "POS on the desktop: no sideways scrolling", s.sw);
  T(!d.errs.length, "no page errors (desktop)", d.errs.slice(0, 2).join(" | ")); await d.ctx.close();
  const ph = await open(390, 844); s = await ph.st();
  T(s.layout === "phone" && !s.desk, "a phone still gets the phone layout", JSON.stringify(s)); await ph.ctx.close();
  await b.close(); console.log(fail ? fail + " FAILED" : "ALL PASSED"); process.exit(fail ? 1 : 0);
})();
