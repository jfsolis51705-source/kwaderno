"use client";
import { z } from "zod";
import type { OrderItem } from "./parse-order";

/**
 * Optional on-device language model ("smart mode"), the same idea as running a ~1 GB model in
 * airplane mode on a phone. Runs in the browser through WebLLM + WebGPU:
 *  - downloaded ONCE (Wi-Fi recommended), then cached by the browser and usable fully offline;
 *  - never required: if WebGPU is missing, the download fails, or the model answers badly, the
 *    rule-based parser (parse-order.ts) is used instead, so selling never depends on it.
 * The library is loaded at runtime from a pinned CDN URL (not bundled), so phones that never turn smart mode
 * on never download it and the app build needs no extra package. public/sw.js caches it for offline use.
 */
export const LOCAL_MODEL_ID = "Llama-3.2-1B-Instruct-q4f16_1-MLC";
export const WEBLLM_URL = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm";

type WebLLM = {
  CreateMLCEngine(model: string, cfg: { initProgressCallback?: (r: { progress: number; text: string }) => void }): Promise<unknown>;
};
const READY_KEY = "kw_local_ai_ready";

type Engine = {
  chat: {
    completions: {
      create(req: {
        messages: { role: "system" | "user"; content: string }[];
        temperature?: number;
        max_tokens?: number;
        response_format?: { type: "json_object" };
      }): Promise<{ choices: { message: { content: string | null } }[] }>;
    };
  };
};

let engine: Promise<Engine> | null = null;

/** WebGPU present and an adapter available (Chrome/Edge on recent Android & desktop, Safari 26+). */
export async function localAiSupported() {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
    return !!gpu && !!(await gpu.requestAdapter());
  } catch {
    return false;
  }
}

/** True once the model finished downloading on this phone (it is then in the browser's cache). */
export function localAiDownloaded() {
  try {
    return localStorage.getItem(READY_KEY) === LOCAL_MODEL_ID;
  } catch {
    return false;
  }
}

/** Loads (and the first time, downloads) the model. Progress is 0..1. Safe to call repeatedly. */
export function loadLocalAi(onProgress?: (p: { progress: number; text: string }) => void) {
  engine ??= (async () => {
    const url: string = WEBLLM_URL;
    const webllm = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as WebLLM;
    const e = (await webllm.CreateMLCEngine(LOCAL_MODEL_ID, {
      initProgressCallback: (r: { progress: number; text: string }) => onProgress?.({ progress: r.progress, text: r.text }),
    })) as unknown as Engine;
    try {
      localStorage.setItem(READY_KEY, LOCAL_MODEL_ID);
    } catch {}
    return e;
  })().catch((err) => {
    engine = null;
    throw err;
  });
  return engine;
}

/** Forget the "downloaded" flag (e.g. after the browser cleared its storage). */
export function resetLocalAi() {
  engine = null;
  try {
    localStorage.removeItem(READY_KEY);
  } catch {}
}

const replySchema = z.object({
  items: z.array(z.object({ name: z.string().trim().min(1).max(120), qty: z.coerce.number().positive().max(999) })).max(50),
});

/**
 * Turns a messy Taglish order into items using the on-device model. The catalog names are given
 * so the model can pick real products; the app still re-matches every name against the catalog.
 * Returns null on any failure so the caller falls back to the rules.
 */
export async function llmParseOrder(text: string, catalogNames: string[]): Promise<OrderItem[] | null> {
  try {
    const e = await loadLocalAi();
    const res = await e.chat.completions.create({
      temperature: 0,
      max_tokens: 400,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'You read customer orders at a Filipino sari-sari store (English, Filipino or Taglish). Reply ONLY with JSON: {"items":[{"name":string,"qty":number}]}. ' +
            "Use the closest product name from the catalog when it is clear. Quantity words: isa/isang=1, dalawa=2, tatlo=3, apat=4, lima=5, anim=6, pito=7, walo=8, siyam=9, sampu=10, kalahati=0.5. Default qty is 1. Ignore words like pabili, po, nga, lang.",
        },
        { role: "user", content: `Catalog: ${catalogNames.slice(0, 150).join("; ")}\n\nOrder: ${text}` },
      ],
    });
    const raw = res.choices[0]?.message.content ?? "";
    const parsed = replySchema.safeParse(JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1)));
    if (!parsed.success || parsed.data.items.length === 0) return null;
    return parsed.data.items.map((i) => ({ qty: i.qty, phrase: i.name }));
  } catch {
    return null;
  }
}
