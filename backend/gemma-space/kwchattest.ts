// Test of kw-chat (the chat's free online Gemma 4) with a made-up Supabase and a made-up Google: busy (503), slow, silent, refused key.
// No real key, no internet. Usage: deno run -A --no-check --node-modules-dir=auto backend/gemma-space/kwchattest.ts
let handler: (r: Request) => Promise<Response>;
// deno-lint-ignore no-explicit-any
(Deno as any).serve = (h: any) => { handler = h; return {}; };
const J = (s: number, b: unknown) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });
type Plan = { ms?: number; st?: number; text?: string };
let plan: (model: string, n: number, body: string) => Plan = () => ({}), calls: { model: string; body: string }[] = [], allowed = "ok";
globalThis.fetch = (async (input: Request | string, init?: RequestInit) => {
  const u = new URL(typeof input === "string" ? input : input.url);
  if (u.host === "fake.supabase.co") return u.pathname === "/auth/v1/user" ? J(200, { id: "u1", aud: "authenticated", role: "authenticated" }) : J(200, u.pathname.endsWith("kw_read_allowed") ? allowed : null);
  if (u.pathname.endsWith("/models")) return J(200, { models: ["gemma-4-31b-it", "gemma-4-26b-a4b-it", "gemini-2.5-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-4.0-flash-image", "other"].map((n) => ({ name: "models/" + n })) });
  const model = u.pathname.replace(/.*\/|:.*/g, "").replace("models/", ""), body = String(init?.body); calls.push({ model, body });
  const p = plan(model, calls.length, body);
  await new Promise<void>((ok, no) => { const t = setTimeout(ok, p.ms ?? 5); init?.signal?.addEventListener("abort", () => { clearTimeout(t); no(new DOMException("stopped", "AbortError")); }); });
  return p.st ? J(p.st, {}) : J(200, { candidates: [{ content: { parts: [{ text: "secret thinking", thought: true }, { text: p.text ?? "Answer from " + model }] } }] });
}) as typeof fetch;
Deno.env.set("SUPABASE_URL", "https://fake.supabase.co"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service"); Deno.env.set("GOOGLE_AI_KEY", "dummy");
Deno.env.set("KW_CHAT_HEDGE", "200"); Deno.env.set("KW_CHAT_LIMIT", "3000");
await import("../supabase/functions/kw-chat/index.ts");
let bad = 0; const T = (n: string, ok: boolean, x?: unknown) => { console.log((ok ? "PASS " : "FAIL ") + n + (ok ? "" : " | " + JSON.stringify(x))); if (!ok) bad++; };
async function ask(f: typeof plan, extra = {}) { plan = f; calls = []; const t = Date.now(); const r = await handler(new Request("https://x/", { method: "POST", headers: { authorization: "Bearer a.b.c" }, body: JSON.stringify({ q: "How to grow my business", lang: "en", ...extra }) })); return { st: r.status, ms: Date.now() - t, ...(await r.json()) }; }
const flash = (m: string) => m === "gemini-3.5-flash";
let r = await ask(() => ({}));
T("smartest first, the newest one Google offers: one call, a short think, no thinking shown", r.a === "Answer from gemini-3.5-flash" && calls.length === 1 && calls[0].body.includes('"thinkingLevel":"low"'), r);
r = await ask((m) => flash(m) ? { st: 503 } : {}); T("a busy model hands over at once to Gemma 4 31B, thinking off", /31b/.test(r.a) && r.ms < 200 && calls[1].body.includes('"thinkingLevel":"minimal"'), r);
r = await ask((m) => flash(m) ? { ms: 60_000 } : {}); T("a slow model: the next one starts beside it and answers", /31b/.test(r.a) && r.ms < 600, r);
r = await ask((m) => flash(m) ? { ms: 400 } : { ms: 60_000 }); T("the first one still wins when it answers first", flash(r.model) && r.ms < 800, r);
r = await ask((m) => flash(m) || /31b/.test(m) ? { st: 503 } : {}); T("then Gemma 4 26B", /26b/.test(r.a) && r.ms < 300, r);
r = await ask((m) => /lite/.test(m) ? {} : { st: 503 }); T("Flash-Lite comes last", /lite/.test(r.a) && calls.length === 4, r);
r = await ask((_m, n) => n < 6 ? { st: 503 } : {}); T("all busy: asked again until one is free", !!r.a && calls.length === 6, r);
r = await ask(() => ({ st: 503 })); T("always busy: gives up in time, with 503", r.st === 503 && r.ms < 3600 && calls.length <= 8, [r, calls.length]);
r = await ask(() => ({ ms: 60_000 })); T("never answers: gives up at the limit", r.st === 503 && r.ms < 3600, r);
r = await ask(() => ({ st: 429 })); T("free limit reached: 429", r.st === 429, r);
r = await ask(() => ({ st: 403 })); T("a refused key stops at once", r.st === 503 && calls.length === 1, [r, calls.length]);
r = await ask(() => ({ text: "1. Sell more.\n\nUSED: 2" }), { web: [{ title: "Album", text: "a" }, { title: "Business", text: "b" }] });
T("pages: the USED line is taken off and returned", r.a === "1. Sell more." && r.used?.[0] === 2, r);
allowed = "off"; r = await ask(() => ({})); T("switched off by the Super Admin: nothing sent", r.st === 503 && !calls.length, r); allowed = "ok";
r = await ask((_m, _n, b) => b.includes("thinkingConfig") ? { st: 400 } : {}); T("a model that refuses the thinking setting is asked without it", !!r.a && calls.length === 2, r);
console.log(bad ? bad + " FAILED" : "ALL PASS"); Deno.exit(bad ? 1 : 0);
