/// <reference lib="webworker" />
/*
 * Offline handwriting reader. Runs Gemma 4 E2B in the browser (WebGPU) through Transformers.js.
 * The model is downloaded once from Hugging Face and kept in the browser cache, so later
 * reads work with no internet. Everything stays on the phone: the photo is never uploaded.
 */
import {
  AutoProcessor,
  Gemma4ForConditionalGeneration,
  InterruptableStoppingCriteria,
  RawImage,
  TextStreamer,
  env,
  type PreTrainedModel,
  type Processor,
} from "@huggingface/transformers";
import { NOTE_PROMPT, type ReaderIn, type ReaderOut } from "./reader-protocol";

const MODEL_ID = "onnx-community/gemma-4-E2B-it-ONNX";
/** Visual token budgets Gemma 4 supports; the highest reads small handwriting best. */
const IMAGE_BUDGETS = [1120, 560, 280];

env.allowLocalModels = false;
env.useBrowserCache = true;

const post = (m: ReaderOut) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);
let processor: Processor | null = null;
let model: PreTrainedModel | null = null;
let loading: Promise<void> | null = null;
const stopper = new InterruptableStoppingCriteria();

async function load() {
  loading ??= (async () => {
    const files = new Map<string, { loaded: number; total: number }>();
    const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (p.status !== "progress" || !p.file || !p.total) return;
      files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
      let loaded = 0;
      let total = 0;
      for (const f of files.values()) {
        loaded += f.loaded;
        total += f.total;
      }
      post({ type: "progress", loaded, total });
    };
    processor = await AutoProcessor.from_pretrained(MODEL_ID, { progress_callback });
    model = await Gemma4ForConditionalGeneration.from_pretrained(MODEL_ID, { dtype: "q4f16", device: "webgpu", progress_callback });
  })().catch((e) => {
    loading = null;
    throw e;
  });
  await loading;
  post({ type: "ready" });
}

async function read(id: string, image: { data: Uint8ClampedArray; width: number; height: number }) {
  await load();
  const p = processor!;
  const m = model!;
  const started = performance.now();
  const prompt = p.apply_chat_template(
    [{ role: "user", content: [{ type: "image" }, { type: "text", text: NOTE_PROMPT }] }],
    // enable_thinking is passed through to Gemma 4's chat template (not in the published option types).
    { tokenize: false, add_generation_prompt: true, enable_thinking: false } as { tokenize: false; add_generation_prompt: boolean },
  ) as string;
  const raw = new RawImage(image.data, image.width, image.height, 4);

  let lastError: unknown;
  for (const budget of IMAGE_BUDGETS) {
    try {
      (p as unknown as { image_processor: { max_soft_tokens: number } }).image_processor.max_soft_tokens = budget;
      const inputs = await p(prompt, raw, { add_special_tokens: false });
      let text = "";
      stopper.reset();
      const streamer = new TextStreamer(p.tokenizer!, {
        skip_prompt: true,
        skip_special_tokens: true,
        callback_function: (chunk: string) => {
          text += chunk;
          post({ type: "partial", id, text });
        },
      });
      await m.generate({ ...inputs, max_new_tokens: 1536, do_sample: false, streamer, stopping_criteria: stopper });
      post({ type: "done", id, text: text.trim(), ms: Math.round(performance.now() - started), budget });
      return;
    } catch (e) {
      // Out of GPU memory on a big budget: try a smaller one before giving up.
      lastError = e;
    }
  }
  throw lastError;
}

self.onmessage = async (e: MessageEvent<ReaderIn>) => {
  const msg = e.data;
  try {
    if (msg.type === "load") await load();
    else if (msg.type === "read") await read(msg.id, msg.image);
    else if (msg.type === "stop") stopper.interrupt();
  } catch (err) {
    post({ type: "error", id: msg.type === "read" ? msg.id : undefined, message: err instanceof Error ? err.message : String(err) });
  }
};
