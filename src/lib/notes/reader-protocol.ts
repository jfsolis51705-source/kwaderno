/** Messages between the note scanner page and the handwriting worker. */
export type ReaderIn =
  | { type: "load" }
  | { type: "read"; id: string; image: { data: Uint8ClampedArray; width: number; height: number } }
  | { type: "stop" };

export type ReaderOut =
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready" }
  | { type: "partial"; id: string; text: string }
  | { type: "done"; id: string; text: string; ms: number; budget: number }
  | { type: "error"; id?: string; message: string };

/** One full page as one block of text: no sections, no fields, no summary. */
export const NOTE_PROMPT = [
  "This is a photo of a handwritten notebook page. It may be in English, Filipino (Tagalog), or a mix (Taglish).",
  "Transcribe only the handwriting on the paper page, from top to bottom, as one continuous block of plain text.",
  "Ignore anything that is not handwriting on the page: computer screens, printed headers, logos, the notebook's printed lines, hands and background.",
  "Write single letters and numbers exactly as they appear, even if they are not words, and keep them in their rows.",
  "Keep each handwritten line on one output line. If a number or amount is written far to the right of a line, keep it on that same line after the text, separated by spaces.",
  "Fix obvious misspellings of everyday words and product or brand names (for example \"Styl\" becomes \"Style\", \"Curned Beet\" becomes \"Corned Beef\"), but never change any number, quantity, weight or price.",
  "Keep the line breaks. Do not translate, summarize, add headings, split it into sections or fields, or use Markdown.",
  "If a word cannot be read, write [?] in its place. Output only the transcription.",
].join(" ");
