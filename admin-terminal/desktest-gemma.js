// Terminal side of desktop note reading, with REAL Gemma 4: start llama-server on 127.0.0.1:8080 with --path admin-terminal
// (as the desktop kit does); the KELSON hub is mocked. Usage: node admin-terminal/desktest-gemma.js <note.jpg> <prompt.txt>
const { chromium } = require("playwright"); const fs = require("fs");
const IMG = fs.readFileSync(process.argv[2]).toString("base64"), PROMPT = fs.readFileSync(process.argv[3], "utf8").replace(/Return JSON:[^\n]*$/, "Answer with the text only.");
(async () => { const b = await chromium.launch(), c = await b.newContext(), p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
  let given = false, done = null, beats = 0; const t0 = Date.now();
  await c.route("https://njzuhthfvlaapzgzosbu.supabase.co/**", (r) => { const u = r.request().url(), J = (v) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(v) });
    if (u.endsWith("/rpc/kw_desk_beat")) { beats++; return J({ ok: true, reads: 0 }); }
    if (u.endsWith("/rpc/kw_desk_next")) { if (given) return J(null); given = Date.now(); return J({ id: "j1", mime: "image/jpeg", image: IMG, prompt: PROMPT }); }
    if (u.endsWith("/rpc/kw_desk_done")) { done = JSON.parse(r.request().postData()); done.ms = Date.now() - given; return J(null); }
    if (u.endsWith("/rpc/kw_ai_state")) return J({ claude_on: true });
    if (u.includes("/auth/v1/settings")) return J({ external: { google: false } });
    return J(u.includes("/rpc/") ? {} : []); });
  await p.addInitScript(() => localStorage.setItem("kw-admin-session", JSON.stringify({ access: "JWT", refresh: "r", exp: Date.now() + 3600e3, email: "admin@example.com" })));
  await p.goto("http://127.0.0.1:8080/"); 
  while (!done && Date.now() - t0 < 240000) await p.waitForTimeout(1000);
  const line = await p.textContent("#deskLine").catch(() => "(no deskLine)");
  console.log("beats:", beats, "| done:", done ? JSON.stringify({ ok: done.p_ok, ms: done.ms }) : "none");
  console.log("TEXT SENT BACK:\n" + (done?.p_text || ""));
  console.log("panel:", line); console.log("page errors:", errs.length ? errs.join(" | ") : "none"); await b.close(); })();
