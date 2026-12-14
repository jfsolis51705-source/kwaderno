// Test of kw-read (the KELSON reading server) with fake Supabase answers. The Space URL is sent to a local Gemma 4
// llama-server on 127.0.0.1:8099 (same settings as the Dockerfile), so the read is real. No real keys are used.
// Usage (Space image or llama-server on 127.0.0.1:8099): deno run -A --no-check --node-modules-dir=auto backend/gemma-space/kwreadtest.ts <photo.jpg> <prompt.txt>
const PHOTO = Deno.args[0], PROMPT = await Deno.readTextFile(Deno.args[1]);
let handler: (r: Request) => Promise<Response>;
(Deno as any).serve = (h: any) => { handler = h; return {}; };
const calls: string[] = []; let gemmaMode = "real"; let gemmaAuth = "";
const realFetch = globalThis.fetch;
const J = (s: number, b: unknown) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });
globalThis.fetch = (async (input: any, init?: any) => {
  const req = new Request(input, init), u = new URL(req.url);
  calls.push(u.host + u.pathname);
  if (u.host === "fake.supabase.co") {
    if (u.pathname === "/auth/v1/user") return J(200, { id: "u1", aud: "authenticated", role: "authenticated" });
    if (u.pathname.endsWith("/rpc/kw_ai_state")) return J(200, { claude_on: true });
    if (u.pathname.endsWith("/rpc/kw_read_allowed")) return J(200, "ok");
    if (u.pathname.endsWith("/rpc/kw_read_done")) return J(200, null);
    return J(404, {});
  }
  if (u.host === "kelson-reader-test.hf.space") {
    gemmaAuth = req.headers.get("authorization") || "";
    if (gemmaMode === "asleep") return J(503, { error: "sleeping" });
    if (gemmaMode === "down") throw new Error("down");
    return realFetch("http://127.0.0.1:8099" + u.pathname, { method: "POST", headers: { "content-type": "application/json" }, body: await req.text() });
  }
  if (u.host === "api.anthropic.com") return J(200, { id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "text", text: "CLAUDE READ" }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } });
  throw new Error("unexpected host " + u.host);
}) as typeof fetch;
Deno.env.set("SUPABASE_URL", "https://fake.supabase.co"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service");
Deno.env.set("GEMMA_URL", "https://kelson-reader-test.hf.space/"); Deno.env.set("HF_TOKEN", "hf_dummy");
Deno.env.set("ANTHROPIC_API_KEY", "sk-dummy");
await import("../supabase/functions/kw-read/index.ts");
let ok = 0, bad = 0; const t = (n: string, c: boolean) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n); };
const post = (b: unknown) => handler(new Request("https://x/functions/v1/kw-read", { method: "POST", headers: { authorization: "Bearer JWT" }, body: JSON.stringify(b) }));
const img = { mime: "image/jpeg", data: (() => { const b = Deno.readFileSync(PHOTO); let s = ""; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); })() };
let r = await post({}); let j = await r.json();
t("probe: 400 with gemma and claude on", r.status === 400 && j.gemma === true && j.claude === true);
const noClaude = () => !calls.some((c) => c.startsWith("api.anthropic.com"));
calls.length = 0; const t0 = Date.now();
r = await post({ prompt: PROMPT, images: [img], kind: "text" }); j = await r.json();
console.log("Gemma read (" + ((Date.now() - t0) / 1000).toFixed(1) + " s):\n" + j.text);
t("note: read by Gemma 4, 200, never Claude", r.status === 200 && j.by === "gemma" && !!j.text && noClaude());
t("Space gets the HF token, not the phone's sign-in", gemmaAuth === "Bearer hf_dummy");
gemmaMode = "asleep"; calls.length = 0;
r = await post({ prompt: "Read", images: [img], kind: "text" }); j = await r.json();
t("note, Space asleep: 503 waking, never Claude", r.status === 503 && j.error === "waking" && noClaude());
gemmaMode = "down"; calls.length = 0;
r = await post({ prompt: "Read", images: [img], kind: "text" }); j = await r.json();
t("note, Space down: error, never Claude", r.status === 502 && noClaude());
calls.length = 0;
r = await post({ prompt: "Read", images: [img], kind: "receipt" }); j = await r.json();
t("receipt, Space down: Claude backup", r.status === 200 && j.by === "claude" && j.text === "CLAUDE READ");
gemmaMode = "asleep"; calls.length = 0;
r = await post({ prompt: "Read", images: [img], kind: "bill" }); j = await r.json();
t("bill, Space asleep: Claude backup", r.status === 200 && j.by === "claude");
Deno.env.delete("ANTHROPIC_API_KEY"); gemmaMode = "real";
r = await post({}); j = await r.json();
t("no Claude key: probe says gemma only", r.status === 400 && j.gemma === true && j.claude === false);
Deno.env.delete("HF_TOKEN");
r = await post({}); j = await r.json();
t("neither set: 503 not_set", r.status === 503 && j.error === "not_set");
Deno.env.set("HF_TOKEN", "x"); Deno.env.set("GEMMA_URL", "https://evil.example.com");
r = await post({}); t("a non-Space URL is refused", r.status === 503);
console.log(`\n${ok} pass, ${bad} fail`); Deno.exit(bad ? 1 : 0);
