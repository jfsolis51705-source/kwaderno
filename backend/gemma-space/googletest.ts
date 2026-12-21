// Test of kw-read's Google Gemma 4 reader (GOOGLE_AI_KEY), with fake Supabase, Google and Claude answers. No real keys.
// Usage: deno run -A --no-check --node-modules-dir=auto backend/gemma-space/googletest.ts
let handler: (r: Request) => Promise<Response>;
(Deno as any).serve = (h: any) => { handler = h; return {}; };
const calls: string[] = []; let gMode = "ok"; let gKey = ""; let gBody: any = null; let listed = 0;
const J = (s: number, b: unknown) => new Response(JSON.stringify(b), { status: s, headers: { "content-type": "application/json" } });
globalThis.fetch = (async (input: any, init?: any) => {
  const req = new Request(input, init), u = new URL(req.url);
  calls.push(u.host + u.pathname);
  if (u.host === "fake.supabase.co") {
    if (u.pathname === "/auth/v1/user") return J(200, { id: "u1", aud: "authenticated", role: "authenticated" });
    if (u.pathname.endsWith("/rpc/kw_ai_state")) return J(200, { claude_on: true });
    if (u.pathname.endsWith("/rpc/kw_desktop_online")) return J(200, false);
    if (u.pathname.endsWith("/rpc/kw_read_allowed")) return J(200, "ok");
    if (u.pathname.endsWith("/rpc/kw_read_done")) return J(200, null);
    return J(404, {});
  }
  if (u.host === "generativelanguage.googleapis.com") {
    gKey = req.headers.get("x-goog-api-key") || "";
    if (u.pathname === "/v1beta/models") { listed++; return J(200, { models: [
      { name: "models/gemini-9-pro", supportedGenerationMethods: ["generateContent"] },
      { name: "models/gemma-4-e4b-it", supportedGenerationMethods: ["generateContent"] },
      { name: "models/gemma-4-31b-it", supportedGenerationMethods: ["generateContent"] },
      { name: "models/gemma-4-26b-a4b-it", supportedGenerationMethods: ["generateContent"] },
      { name: "models/gemma-4-31b-embed", supportedGenerationMethods: ["embedContent"] } ] }); }
    if (gMode === "down") throw new Error("down");
    if (gMode === "busy") return J(429, { error: { code: 429 } });
    if (gMode === "badkey") return J(400, { error: { code: 400, status: "INVALID_ARGUMENT" } });
    gBody = { path: u.pathname, ...(await req.json()) };
    return J(200, { candidates: [{ content: { parts: [{ text: "thinking...", thought: true }, { text: "Bigas 2 kg - 110" }] }, finishReason: "STOP" }],
      usageMetadata: { promptTokenCount: 300, candidatesTokenCount: 12 } });
  }
  if (u.host === "api.anthropic.com") return J(200, { id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "text", text: "CLAUDE READ" }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } });
  throw new Error("unexpected host " + u.host);
}) as typeof fetch;
Deno.env.set("SUPABASE_URL", "https://fake.supabase.co"); Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "service");
Deno.env.set("GOOGLE_AI_KEY", "g-dummy"); Deno.env.set("ANTHROPIC_API_KEY", "sk-dummy");
Deno.env.delete("GEMMA_URL"); Deno.env.delete("HF_TOKEN"); Deno.env.delete("GEMMA_MODEL");
await import("../supabase/functions/kw-read/index.ts");
let ok = 0, bad = 0; const t = (n: string, c: boolean) => { c ? ok++ : bad++; console.log((c ? "PASS " : "FAIL ") + n); };
const post = (b: unknown) => handler(new Request("https://x/functions/v1/kw-read", { method: "POST", headers: { authorization: "Bearer JWT" }, body: JSON.stringify(b) }));
const img = { mime: "image/jpeg", data: btoa("not really a photo") };
const noClaude = () => !calls.some((c) => c.startsWith("api.anthropic.com"));

let r = await post({}); let j = await r.json();
t("probe: gemma and google on", r.status === 400 && j.gemma === true && j.google === true);
calls.length = 0;
r = await post({ prompt: "Read the note", images: [img], kind: "text" }); j = await r.json();
t("note: read by Gemma 4 on Google, never Claude", r.status === 200 && j.by === "gemma" && j.where === "google" && noClaude());
t("thinking parts are dropped", j.text === "Bigas 2 kg - 110");
t("largest Gemma 4 chosen (31b-it)", gBody?.path === "/v1beta/models/gemma-4-31b-it:generateContent");
t("Google gets its own key, not the phone's sign-in", gKey === "g-dummy");
t("photo sent inline, KELSON's rules in the message", gBody?.contents?.[0]?.parts?.[0]?.inline_data?.mime_type === "image/jpeg" && /KELSON/.test(gBody.contents[0].parts.at(-1).text) && /Read the note/.test(gBody.contents[0].parts.at(-1).text));
t("temperature 0", gBody?.generationConfig?.temperature === 0);
await post({ prompt: "Read", images: [img], kind: "text" });
t("model list asked once, then kept", listed === 1);
gMode = "busy"; calls.length = 0;
r = await post({ prompt: "Read", images: [img], kind: "text" }); j = await r.json();
t("note, Google busy: 503 busy, never Claude", r.status === 503 && j.error === "busy" && noClaude());
gMode = "down"; calls.length = 0;
r = await post({ prompt: "Read", images: [img], kind: "text" }); j = await r.json();
t("note, Google down: error, never Claude", r.status === 502 && noClaude());
r = await post({ prompt: "Read", images: [img], kind: "receipt" }); j = await r.json();
t("receipt, Google down: Claude backup", r.status === 200 && j.by === "claude");
Deno.env.delete("ANTHROPIC_API_KEY"); gMode = "badkey";
r = await post({ prompt: "Read", images: [img], kind: "bill" }); j = await r.json();
t("bad Google key, no Claude: bad_key", r.status === 502 && j.error === "bad_key");
r = await post({}); j = await r.json();
t("Google key only: probe says gemma on, claude off", r.status === 400 && j.gemma === true && j.claude === false);
Deno.env.set("GEMMA_MODEL", "gemma-4-26b-a4b-it"); gMode = "ok";
await post({ prompt: "Read", images: [img], kind: "text" });
t("GEMMA_MODEL picks the model", gBody?.path === "/v1beta/models/gemma-4-26b-a4b-it:generateContent");
Deno.env.set("GEMMA_MODEL", "gemini-9-pro");
await post({ prompt: "Read", images: [img], kind: "text" });
t("GEMMA_MODEL must be a Gemma 4 model", gBody?.path === "/v1beta/models/gemma-4-31b-it:generateContent");
Deno.env.delete("GOOGLE_AI_KEY");
r = await post({}); j = await r.json();
t("nothing set: 503 not_set", r.status === 503 && j.error === "not_set");
console.log(`\n${ok} pass, ${bad} fail`); Deno.exit(bad ? 1 : 0);
