// KELSON reading server: reads a receipt, bill or text photo with KELSON AI and sends the text back to the phone.
// Owner's decision (see CLAUDE.md): phones without the on-phone reader can ask this server instead.
// - First reader: the Super Admin terminal open on the owner's computer (owner's request, 2026-12-14): the photo waits in
//   private.kw_read_jobs until Gemma 4 on that computer reads it (up to 75 s), then it is wiped (migration 0011).
// - Next reader: Gemma 4 hosted by Google (owner's decision, 2026-12-21), when the project secret GOOGLE_AI_KEY is set
//   (a Google AI Studio key, set by the owner in the Supabase dashboard). No server to run, never asleep. The photo is sent
//   to Google for the read and nothing is kept here; on Google's free tier Google may use what is sent, so real stores need
//   billing turned on for that key. The model is the largest Gemma 4 the key can use (or GEMMA_MODEL, e.g. gemma-4-31b-it).
// - Then: Gemma 4 on KELSON's own private Hugging Face Space (owner's decision, 2026-12-14), when the project
//   secrets GEMMA_URL and HF_TOKEN are set. Text Scan notes (kind "text") and Shelf Scan parts (kind "shelf") are read by Gemma 4 only, never by Claude.
// - 📒 Notebook Scan (kind "notebook", owner's decision 2026-12-24): messy handwriting goes straight to Claude (no Gemma
//   first), Claude Opus 5.6 on low effort with a 25 s limit, so the text is back on the phone in about 15 s. Same switch, limits and log.
// - Backup for receipts and bills only: Claude, when ANTHROPIC_API_KEY is set and the Super Admin's "Claude AI" switch is on.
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

// Gemma 4 on Google: the model is GEMMA_MODEL if set, else the largest Gemma 4 this key may use (asked once, kept 6 h).
const GOOGLE = "https://generativelanguage.googleapis.com/v1beta";
let gModel = "", gAt = 0;
async function googleModel(apiKey: string): Promise<string> {
  const set = (Deno.env.get("GEMMA_MODEL") || "").trim();
  if (/^gemma-4[a-z0-9.-]*$/.test(set)) return set;
  if (gModel && Date.now() - gAt < 6 * 3600_000) return gModel;
  const r = await fetch(`${GOOGLE}/models?pageSize=1000`, { headers: { "x-goog-api-key": apiKey } });
  if (!r.ok) return "";
  const j = await r.json(), size = (n: string) => { const m = /-(\d+)b/.exec(n); return m ? +m[1] : 0; };
  const names: string[] = (j?.models || []).filter((m: { name?: string; supportedGenerationMethods?: string[] }) =>
    /^models\/gemma-4[a-z0-9.-]*$/.test(m?.name || "") && (m.supportedGenerationMethods || ["generateContent"]).includes("generateContent"))
    .map((m: { name: string }) => m.name.slice(7)).sort((a: string, b: string) => size(b) - size(a) || (b.endsWith("-it") ? 1 : 0) - (a.endsWith("-it") ? 1 : 0));
  gModel = names[0] || ""; gAt = Date.now(); return gModel;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return out(405, { error: "method" });
  const key = Deno.env.get("ANTHROPIC_API_KEY"), gemmaUrl = (Deno.env.get("GEMMA_URL") || "").replace(/\/+$/, ""), hfToken = Deno.env.get("HF_TOKEN") || "";
  const gemma = /^https:\/\/[a-z0-9-]+\.hf\.space$/.test(gemmaUrl) && !!hfToken;
  const googleKey = Deno.env.get("GOOGLE_AI_KEY") || "", google = !!googleKey;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const jwt = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: who } = jwt ? await admin.auth.getUser(jwt) : { data: null };
  const uid = who?.user?.id;
  if (!uid) return out(401, { error: "sign_in" });
  const { data: ai } = await admin.rpc("kw_ai_state"); // the Super Admin's "Claude AI" switch
  const claude = !!key && !(ai && ai.claude_on === false);
  const { data: desk } = await admin.rpc("kw_desktop_online"); // the Super Admin terminal is open and reading
  const desktop = desk === true;
  if (!key && !gemma && !desktop && !google) return out(503, { error: "not_set" });
  if (!claude && !gemma && !desktop && !google) return out(503, { error: "off" });

  let prompt = "", images: { mime: string; data: string }[] = [], json = false, kind = "";
  try {
    const b = await req.json();
    prompt = String(b.prompt || ""); json = !!b.json; kind = String(b.kind || "");
    if (!b.images) return out(400, { error: "images", gemma: gemma || desktop || google, claude, desktop, google }); // the phone's "is it on?" check: which readers are on
    images = (Array.isArray(b.images) ? b.images : []).map((i: { mime?: string; data?: string }) => ({ mime: String(i?.mime || ""), data: String(i?.data || "") }));
  } catch { return out(400, { error: "bad_request" }); }
  if (!images.length || images.length > 2) return out(400, { error: "images" }); // reading only: a photo is required
  if (images.some((i) => !MIMES.has(i.mime) || !i.data || i.data.length > 5_600_000)) return out(400, { error: "image" });
  if (!prompt.trim() || prompt.length > 12000) return out(400, { error: "prompt" });

  const noClaude = kind === "text" || kind === "shelf"; // notes and shelves: Gemma 4 only, never Claude (owner, 2026-12-24: "No don't use Claude")
  const { data: ok, error: rlErr } = await admin.rpc("kw_read_allowed", { p_uid: uid, p_claude: kind === "notebook" || (!noClaude && !gemma && !desktop && !google) });
  if (rlErr) return out(500, { error: "server" });
  if (ok === "off") return out(503, { error: "off" });
  if (ok !== "ok") return out(429, { error: ok === "cap" ? "busy" : "too_many" });

  const t0 = Date.now(), nb = kind === "notebook";
  if (nb && !claude) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: 0, p_tokens: 0 }); return out(503, { error: "off" }); }
  if (desktop && !nb) { // Gemma 4 on the Super Admin's computer: wait for the terminal to read it, then wipe the job
    const { data: id } = await admin.rpc("kw_job_add", { p_uid: uid, p_kind: kind, p_prompt: prompt, p_json: json, p_images: images });
    if (id) {
      for (let waited = 0; waited < 75_000; waited += 1500) {
        await new Promise((r) => setTimeout(r, 1500));
        const { data: j } = await admin.rpc("kw_job_get", { p_id: id });
        if (!j || j.status === "failed") break;
        if (j.status === "done" && String(j.text || "").trim()) {
          await admin.rpc("kw_job_drop", { p_id: id });
          await admin.rpc("kw_read_done", { p_uid: uid, p_ok: true, p_ms: Date.now() - t0, p_tokens: 0 });
          return out(200, { text: String(j.text), truncated: !!j.truncated, by: "gemma", where: "desktop" });
        }
        if (j.status === "waiting" && waited >= 20_000) break; // nobody took it: the terminal was closed
      }
      await admin.rpc("kw_job_drop", { p_id: id });
    }
    if (!google && !gemma && !(claude && !noClaude)) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 }); return out(502, { error: "error" }); }
  }
  if (google && !nb) { // Gemma 4 hosted by Google: the photo goes in, only text comes back
    let st = 0;
    try {
      const model = await googleModel(googleKey);
      if (model) {
        const ac = new AbortController(), tm = setTimeout(() => ac.abort(), Math.max(20_000, 120_000 - (Date.now() - t0)));
        const r = await fetch(`${GOOGLE}/models/${model}:generateContent`, { method: "POST", signal: ac.signal,
          headers: { "content-type": "application/json", "x-goog-api-key": googleKey },
          body: JSON.stringify({ generationConfig: { temperature: 0, maxOutputTokens: 1500 },
            contents: [{ role: "user", parts: [ // Gemma takes no separate system text: KELSON's rules go first in the message
              ...images.map((i) => ({ inline_data: { mime_type: i.mime, data: i.data } })),
              { text: SYSTEM + "\n\n" + prompt + (json ? "\n\nAnswer with JSON only." : "") } ] }] }) }).finally(() => clearTimeout(tm));
        st = r.status;
        if (r.ok) {
          const j = await r.json(), c = j?.candidates?.[0];
          const text = (c?.content?.parts || []).filter((x: { thought?: boolean }) => !x?.thought).map((x: { text?: string }) => x?.text || "").join("");
          const tokens = (j?.usageMetadata?.promptTokenCount || 0) + (j?.usageMetadata?.candidatesTokenCount || 0);
          if (text.trim()) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: true, p_ms: Date.now() - t0, p_tokens: tokens });
            return out(200, { text, truncated: c?.finishReason === "MAX_TOKENS", by: "gemma", where: "google" }); }
        }
      }
    } catch { /* timed out or unreachable: the next reader below */ }
    if (!gemma && !(claude && !noClaude)) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 });
      return out(st === 429 ? 503 : 502, { error: st === 429 ? "busy" : st === 400 || st === 401 || st === 403 ? "bad_key" : "error" }); }
  }
  if (gemma && !nb) { // Gemma 4 on KELSON's private Space: the photo goes in, only text comes back
    try {
      const ac = new AbortController(), tm = setTimeout(() => ac.abort(), Math.max(20_000, 140_000 - (Date.now() - t0)));
      const r = await fetch(gemmaUrl + "/v1/chat/completions", { method: "POST", signal: ac.signal,
        headers: { "content-type": "application/json", authorization: "Bearer " + hfToken },
        body: JSON.stringify({ temperature: 0, max_tokens: 1500, chat_template_kwargs: { enable_thinking: false },
          messages: [{ role: "system", content: SYSTEM }, { role: "user", content: [
            ...images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.mime};base64,${i.data}` } })),
            { type: "text", text: prompt + (json ? "\n\nAnswer with JSON only." : "") } ] }] }) }).finally(() => clearTimeout(tm));
      if (r.ok) {
        const j = await r.json(), text = String(j?.choices?.[0]?.message?.content || "");
        const tokens = (j?.usage?.prompt_tokens || 0) + (j?.usage?.completion_tokens || 0);
        if (text.trim()) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: true, p_ms: Date.now() - t0, p_tokens: tokens });
          return out(200, { text, truncated: j?.choices?.[0]?.finish_reason === "length", by: "gemma" }); }
      } else if (r.status === 503 && !(claude && !noClaude)) { // the free Space is waking up (after 48 h asleep)
        await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 }); return out(503, { error: "waking" }); }
    } catch { /* timed out or unreachable: Claude below for receipts and bills, else an error */ }
    if (!(claude && !noClaude)) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 }); return out(502, { error: "error" }); }
  }
  if (noClaude || !claude) { await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 }); return out(503, { error: "off" }); } // notes: never Claude
  const client = new Anthropic({ apiKey: key!, timeout: nb ? 25_000 : 120_000, maxRetries: nb ? 0 : 1 });
  try {
    // deno-lint-ignore no-explicit-any
    const params: any = {
      // notebooks: the newest Opus on low effort (thinking can't be turned off; low keeps it short) for a ~15 s answer
      model: nb ? "claude-opus-5-6" : "claude-opus-5-5", max_tokens: nb ? 3000 : 8000, system: SYSTEM,
      output_config: { effort: nb ? "low" : "medium" },
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
      messages: [{ role: "user", content: [
        ...images.map((i) => ({ type: "image", source: { type: "base64", media_type: i.mime, data: i.data } })),
        { type: "text", text: prompt + (json ? "\n\nAnswer with JSON only." : "") },
      ] }],
    };
    const r = await client.beta.messages.create(params);
    const text = r.content.map((c) => (c.type === "text" ? c.text : "")).join("");
    const tokens = (r.usage?.input_tokens || 0) + (r.usage?.output_tokens || 0);
    await admin.rpc("kw_read_done", { p_uid: uid, p_ok: r.stop_reason !== "refusal" && !!text, p_ms: Date.now() - t0, p_tokens: tokens });
    if (r.stop_reason === "refusal") return out(422, { error: "refused" });
    return out(200, { text, truncated: r.stop_reason === "max_tokens", by: "claude" });
  } catch (e) {
    const st = (e as { status?: number })?.status || 0;
    await admin.rpc("kw_read_done", { p_uid: uid, p_ok: false, p_ms: Date.now() - t0, p_tokens: 0 });
    const slow = e instanceof Anthropic.APIConnectionTimeoutError;
    return out(st === 429 || st === 529 ? 503 : slow ? 504 : 502, { error: st === 401 ? "bad_key" : st === 429 || st === 529 ? "busy" : slow ? "slow" : "error" });
  }
});
