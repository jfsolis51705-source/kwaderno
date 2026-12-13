"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReaderIn, ReaderOut } from "./reader-protocol";

export type ReaderState =
  | { kind: "checking" }
  | { kind: "unsupported"; reason: string }
  | { kind: "idle" }
  | { kind: "downloading"; loaded: number; total: number }
  | { kind: "ready" }
  | { kind: "error"; message: string };

const READY_FLAG = "kw-note-reader-downloaded";

/** Phones from 2025 on: WebGPU in Chrome (Android 12+) or Safari 26 (iOS 26). */
async function checkSupport(): Promise<string | null> {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (!gpu) return "This browser can't run the offline reader. Use Chrome on Android, or Safari on iOS 26 or newer.";
  try {
    if (!(await gpu.requestAdapter())) return "This phone's graphics chip isn't available to the browser, so the offline reader can't run here.";
  } catch {
    return "This phone's graphics chip isn't available to the browser, so the offline reader can't run here.";
  }
  return null;
}

export function useHandwritingReader() {
  const worker = useRef<Worker | null>(null);
  const pending = useRef(new Map<string, { onPartial: (t: string) => void; resolve: (r: { text: string; ms: number }) => void; reject: (e: Error) => void }>());
  const [state, setState] = useState<ReaderState>({ kind: "checking" });

  const getWorker = useCallback(() => {
    if (worker.current) return worker.current;
    const w = new Worker(new URL("./handwriting.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<ReaderOut>) => {
      const m = e.data;
      if (m.type === "progress") setState({ kind: "downloading", loaded: m.loaded, total: m.total });
      else if (m.type === "ready") {
        localStorage.setItem(READY_FLAG, "1");
        setState({ kind: "ready" });
      } else if (m.type === "partial") pending.current.get(m.id)?.onPartial(m.text);
      else if (m.type === "done") {
        pending.current.get(m.id)?.resolve({ text: m.text, ms: m.ms });
        pending.current.delete(m.id);
      } else if (m.type === "error") {
        if (m.id && pending.current.has(m.id)) {
          pending.current.get(m.id)!.reject(new Error(m.message));
          pending.current.delete(m.id);
        } else setState({ kind: "error", message: m.message });
      }
    };
    worker.current = w;
    return w;
  }, []);

  const send = useCallback((m: ReaderIn, transfer: Transferable[] = []) => getWorker().postMessage(m, transfer), [getWorker]);

  const download = useCallback(() => {
    // Ask the browser not to evict the 2–3 GB model when storage gets tight.
    navigator.storage?.persist?.().catch(() => {});
    setState({ kind: "downloading", loaded: 0, total: 0 });
    send({ type: "load" });
  }, [send]);

  useEffect(() => {
    let cancelled = false;
    checkSupport().then((reason) => {
      if (cancelled) return;
      if (reason) setState({ kind: "unsupported", reason });
      else if (localStorage.getItem(READY_FLAG)) download(); // already on the phone: load from cache
      else setState({ kind: "idle" });
    });
    return () => {
      cancelled = true;
      worker.current?.terminate();
      worker.current = null;
    };
  }, [download]);

  const read = useCallback(
    (image: { data: Uint8ClampedArray; width: number; height: number }, onPartial: (t: string) => void) =>
      new Promise<{ text: string; ms: number }>((resolve, reject) => {
        const id = crypto.randomUUID();
        pending.current.set(id, { onPartial, resolve, reject });
        send({ type: "read", id, image }, [image.data.buffer]);
      }),
    [send],
  );

  const stop = useCallback(() => send({ type: "stop" }), [send]);
  return { state, download, read, stop };
}
