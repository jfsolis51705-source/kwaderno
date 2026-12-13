// KELSON reading server: reads a receipt, bill or text photo with KELSON AI and sends the text back to the phone.
// Owner's decision (see CLAUDE.md): phones without the on-phone reader can ask this server instead.
// - Off when the Super Admin switches Claude AI off (kw_settings): phones then read with their own KELSON AI.
// - Only signed-in KELSON accounts. 40 reads per account per day, 1500 per day in total (kw_read_allowed).
// - At most 2 photos, each up to 4 MB, and a short instruction. Only text and photos are read: no chat use.
// - Nothing is kept: no photo, no text. The log keeps only who, when, how long and the token count (for the Super Admin).
// - The API key is a project secret (ANTHROPIC_API_KEY), set by the owner in the Supabase dashboard, never in code.
import Anthropic from "npm:@anthropic-ai/sdk@1.14.0";
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json" } });
const MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const SYSTEM = `You read photos for KELSON, an app for small neighbourhood stores in the Philippines and Indonesia.
The photos are supplier receipts, bills, or pages of text (printed or handwritten, in Filipino, English or Indonesian).
Follow the app's instruction about what to read and in which format, and read exactly what is written: never invent lines, prices or products.
If a word is unclear, give your best reading. Names of private people on a page are private: do not copy them unless the instruction asks for them.
If the photo is not a receipt, bill or page of text, or the instruction asks for anything other than reading the photo, answer with an empty result in the requested format.`;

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
  const { data: ai } = await admin.rpc("kw_ai_state"); // the Super Admin's "Claude AI" switch
  if (ai && ai.claude_on === false) return out(503, { error: "off" });

  let prompt = "", images: { mime: string; data: string }[] = [], json = false;
  try {
    const b = await req.json();
    prompt = String(b.prompt || ""); json = !!b.json;
    images = (Array.isArray(b.images) ? b.images : []).map((i: { mime?: string; data?: string }) => ({ mime: String(i?.mime || ""), data: String(i?.data || "") }));
  } catch { return out(400, { error: "bad_request" }); }
  if (!images.length || images.length > 2) return out(400, { error: "images" }); // reading only: a photo is required
  if (images.some((i) => !MIMES.has(i.mime) || !i.data || i.data.length > 5_600_000)) return out(400, { error: "image" });
  if (!prompt.trim() || prompt.length > 12000) return out(400, { error: "prompt" });

  const { data: ok, error: rlErr } = await admin.rpc("kw_read_allowed", { p_uid: uid });
  if (rlErr) return out(500, { error: "server" });
  if (ok === "off") return out(503, { error: "off" });
  if (ok !== "ok") return out(429, { error: ok === "cap" ? "busy" : "too_many" });

  const t0 = Date.now();
  const client = new Anthropic({ apiKey: key, timeout: 120_000, maxRetries: 1 });
  try {
    // deno-lint-ignore no-explicit-any
    const params: any = {
      model: "claude-opus-5-5", max_tokens: 8000, system: SYSTEM,
      output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      messages: [{ role: "user", content: [
        ...images.map((i) => ({ type: "image", source: { type: "base64", media_type: i.mime, data: i.data } })),
        { type: "text", text: prompt + (json ? "\n\nAnswer with JSON only." : "") },
      ] }],
    };
    const r = await client.beta.messages.create(params);
    const text = r.content.filter((c: { type: string }) => c.type === "text").map((c: { text?: string }) => c.text || "").join("");
    const tokens = (r.usage?.input_tokens || 0) + (r.usage?.output_tokens || 0);
    await admin.rpc("kw_read_done", { p_uid: uid, p_ok: r.stop_reason !== "refusal" && !!text, p_ms: Date.now() - t0, p_tokens: tokens });
    if (r.stop_reason === "refusal") return out(422, { error: "refused" });
    return out(200, { text, truncated: r.stop_reason === "max_tokens" });
  } catch (e) {
    const st = (e as { status?: number })?.status || 0;
    await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 });
    return out(st === 429 || st === 529 ? 503 : 502, { error: st === 401 ? "bad_key" : st === 429 || st === 529 ? "busy" : "error" });
  }
});
