// Sign-in test (mocked KELSON hub): Google button, email sign-in link, forgot password + new password,
// coming back with a session in the address, "keep me signed in", sign out.
// Usage: node admin-terminal/signintest.js http://127.0.0.1:8099/   (serve admin-terminal/ there)
const { chromium } = require("playwright");
(async () => {
  const site = process.argv[2] || "http://127.0.0.1:8099/";
  const b = await chromium.launch(); const c = await b.newContext(); const p = await c.newPage();
  let pass = 0, fail = 0; const ok = (n, v) => { v ? pass++ : fail++; console.log((v ? "PASS " : "FAIL ") + n); };
  const sent = []; let pwSet = null, loggedOut = false;
  const json = (r, body, status = 200) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  await c.route("**/auth/v1/otp**", (r) => { sent.push({ kind: "otp", url: r.request().url(), body: JSON.parse(r.request().postData()) }); json(r, {}); });
  await c.route("**/auth/v1/recover**", (r) => { sent.push({ kind: "recover", url: r.request().url(), body: JSON.parse(r.request().postData()) }); json(r, {}); });
  await c.route("**/auth/v1/token**", (r) => json(r, { msg: "Invalid login credentials" }, 400));
  await c.route("**/auth/v1/user", (r) => { if (r.request().method() === "PUT") { pwSet = JSON.parse(r.request().postData()).password; return json(r, { email: "admin@example.com" }); }
    json(r, { email: "admin@example.com" }); });
  await c.route("**/auth/v1/logout", (r) => { loggedOut = true; r.fulfill({ status: 204, body: "" }); });
  await c.route("**/auth/v1/authorize**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>google</p>" }));
  await c.route("**/rest/v1/rpc/**", (r) => json(r, r.request().url().includes("kw_admin_overview") ? { accounts: 1, phones: 1, claude_on: true, at: new Date().toISOString() } : []));
  await c.route("**/rest/v1/kw_docs**", (r) => json(r, []));
  await c.route("http://127.0.0.1:8080/**", (r) => r.abort());

  await p.goto(site); await p.waitForSelector("#signin:not([hidden])");
  ok("Google button shown", await p.isVisible("#siGoogle"));
  await p.fill("#siEmail", "admin@example.com"); await p.fill("#siPass", "wrong"); await p.click("#siBtn");
  await p.waitForFunction(() => /Wrong email or password/.test(document.querySelector("#siMsg").textContent));
  ok("wrong password explains the email link", true);
  await p.click("#siLink"); await p.waitForFunction(() => /Check admin@example.com/.test(document.querySelector("#siMsg").textContent));
  ok("sign-in link: no new accounts, comes back here", sent[0]?.kind === "otp" && sent[0].body.create_user === false && decodeURIComponent(sent[0].url).includes("redirect_to=" + site));
  await p.click("#siForgot"); await p.waitForFunction(() => document.querySelectorAll("#siMsg").length && /Check/.test(document.querySelector("#siMsg").textContent));
  ok("forgot password sends a reset link", sent[1]?.kind === "recover" && sent[1].body.email === "admin@example.com");
  await p.reload(); await p.waitForSelector("#signin:not([hidden])");
  ok("email remembered", (await p.inputValue("#siEmail")) === "admin@example.com");
  await Promise.all([p.waitForURL(/authorize\?provider=google/), p.click("#siGoogle")]);
  ok("Google goes to Google sign-in and back here", decodeURIComponent(p.url()).includes("redirect_to=" + site));

  await p.goto(site + "#access_token=AT1&refresh_token=RT1&expires_in=3600&token_type=bearer&type=magiclink");
  await p.waitForSelector("#app:not([hidden])");
  ok("back from email/Google: terminal opens", (await p.textContent("#who")) === "admin@example.com");
  ok("session removed from the address", !p.url().includes("access_token"));
  const p2 = await c.newPage(); await p2.goto(site); await p2.waitForSelector("#app:not([hidden])");
  ok("keep me signed in: new window opens signed in", true); await p2.close();
  await p.click("#outBtn"); await p.waitForSelector("#signin:not([hidden])");
  ok("sign out clears the saved session", loggedOut && !(await p.evaluate(() => localStorage.getItem("kw-admin-session"))));

  await p.goto("about:blank"); await p.goto(site + "#access_token=AT2&refresh_token=RT2&expires_in=3600&type=recovery");
  await p.waitForSelector("#pwForm:not([hidden])");
  ok("reset link shows Set a new password", await p.isHidden("#siForm"));
  await p.fill("#pwNew", "a-new-pass-123"); await p.click("#pwForm button"); await p.waitForSelector("#app:not([hidden])");
  ok("new password saved, terminal opens", pwSet === "a-new-pass-123");

  await p.goto("about:blank"); await p.goto(site + "#error=access_denied&error_description=Email+link+is+invalid+or+has+expired");
  await p.waitForFunction(() => /expired/.test(document.querySelector("#siMsg").textContent));
  ok("expired link explained", true);
  console.log(`${pass} pass, ${fail} fail`); await b.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
