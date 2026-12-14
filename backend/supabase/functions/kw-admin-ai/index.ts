// Super Admin desktop terminal: answers the Super Admin's questions with Claude, from the numbers the terminal sends.
// - Super Admin accounts only, 300 answers a day, and only while the "Claude AI" switch is on (kw_admin_ai_allowed).
//   Switched off, the terminal answers with Gemma 4 on the Super Admin's own computer instead.
// - The terminal sends counts, area totals and store messages (no customer names); nothing is kept here.
// - The API key is the project secret ANTHROPIC_API_KEY (set in the Supabase dashboard), never in code.
import Anthropic from "npm:@anthropic-ai/sdk@1.14.0";
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
const SYSTEM = `You are the assistant in the KELSON Super Admin terminal. KELSON is a store app for small neighbourhood stores
(sari-sari stores in the Philippines, warung in Indonesia). The Super Admin runs KELSON: accounts, linked phones, the
photo reading server, store messages and area reports. Answer from the data block you are given; if the data does not
answer the question, say what is missing and which terminal command shows it (/overview, /areas, /reports, /usage).
Be short and concrete: numbers first, then one or two suggestions. Follow Philippine (RA 10173) and Indonesian (UU PDP)
privacy law: never ask for or repeat customer names, phone numbers or exact addresses.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out(405, { error: "method" });
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return out(503, { error: "not_set" });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = jwt ? await admin.auth.getUser(jwt) : { data: null };
  const uid = who?.user?.id;
  if (!uid) return out(401, { error: "sign_in" });

  let messages: { role: "user" | "assistant"; content: string }[] = [], context = "";
  try {
    const b = await req.json();
    context = String(b.context || "").slice(0, 60000);
    messages = (Array.isArray(b.messages) ? b.messages : []).slice(-12)
      .map((m: { role?: string; content?: string }) => ({ role: m?.role === "assistant" ? "assistant" : "user", content: String(m?.content || "").slice(0, 4000) }))
      .filter((m: { content: string }) => m.content.trim());
  } catch { return out(400, { error: "bad_request" }); }
  if (!messages.length || messages[messages.length - 1].role !== "user") return out(400, { error: "messages" });

  const { data: ok, error: rlErr } = await admin.rpc("kw_admin_ai_allowed", { p_uid: uid });
  if (rlErr) return out(500, { error: "server" });
  if (ok === "not_admin") return out(403, { error: "not_admin" });
  if (ok === "off") return out(503, { error: "off" });
  if (ok !== "ok") return out(429, { error: "too_many" });

  const client = new Anthropic({ apiKey: key, timeout: 120_000, maxRetries: 1 });
  try {
    // deno-lint-ignore no-explicit-any
    const params: any = {
      model: "claude-opus-5-5", max_tokens: 6000,
      system: SYSTEM + "\n\n<data>\n" + context + "\n</data>",
      output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      messages,
    };
    const r = await client.beta.messages.create(params);
    if (r.stop_reason === "refusal") return out(422, { error: "refused" });
    const text = r.content.filter((c: { type: string }) => c.type === "text").map((c: { text?: string }) => c.text || "").join("");
    return out(200, { text, truncated: r.stop_reason === "max_tokens" });
  } catch (e) {
    const st = (e as { status?: number })?.status || 0;
    return out(st === 429 || st === 529 ? 503 : 502, { error: st === 401 ? "bad_key" : st === 429 || st === 529 ? "busy" : "error" });
  }
});
