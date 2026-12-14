"use client";

import { useEffect, useState } from "react";

/**
 * View-only protection for the web portal: no copying, saving, printing or right-click, and the screen
 * is hidden when the page loses focus (screen-capture tools take focus) or on Print Screen.
 * Only the owner's own accounts are exempt (checked on the server by /api/screen-allow).
 * A web page cannot block a phone's own screenshot buttons; the Android app does that with FLAG_SECURE.
 */
export function ScreenGuard() {
  const [on, setOn] = useState(true);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/screen-allow", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { allowed: false }))
      .then((d: { allowed?: boolean }) => { if (alive && d.allowed) setOn(false); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!on) return;
    const editable = (t: EventTarget | null) => t instanceof Element && !!t.closest("input, textarea, [contenteditable='true']");
    const block = (e: Event) => { if (!editable(e.target)) e.preventDefault(); };
    const copy = (e: ClipboardEvent) => {
      if (editable(e.target)) return;
      e.preventDefault();
      e.clipboardData?.setData("text/plain", "KELSON — copying is not allowed.");
    };
    const hide = () => {
      setHidden(true);
      navigator.clipboard?.writeText("KELSON — screenshots are not allowed.").catch(() => {});
    };
    const key = (e: KeyboardEvent) => {
      const k = (e.key || "").toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      if (k === "printscreen" || (e.metaKey && e.shiftKey && ["3", "4", "5", "s"].includes(k))) { e.preventDefault(); hide(); return; }
      if (k === "f12" || (mod && ["s", "p", "u"].includes(k)) || (mod && e.shiftKey && ["i", "j", "c"].includes(k)) || (mod && ["c", "x"].includes(k) && !editable(e.target))) e.preventDefault();
    };
    const keyUp = (e: KeyboardEvent) => { if ((e.key || "").toLowerCase() === "printscreen") hide(); };
    const blur = () => setHidden(true);
    const vis = () => { if (document.hidden) setHidden(true); };
    document.documentElement.classList.add("kw-protected");
    ["contextmenu", "dragstart", "selectstart"].forEach((ev) => document.addEventListener(ev, block, true));
    document.addEventListener("copy", copy, true);
    document.addEventListener("cut", copy, true);
    document.addEventListener("keydown", key, true);
    document.addEventListener("keyup", keyUp, true);
    window.addEventListener("blur", blur);
    window.addEventListener("beforeprint", blur);
    document.addEventListener("visibilitychange", vis);
    return () => {
      document.documentElement.classList.remove("kw-protected");
      ["contextmenu", "dragstart", "selectstart"].forEach((ev) => document.removeEventListener(ev, block, true));
      document.removeEventListener("copy", copy, true);
      document.removeEventListener("cut", copy, true);
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("keyup", keyUp, true);
      window.removeEventListener("blur", blur);
      window.removeEventListener("beforeprint", blur);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [on]);

  if (!on) return null;
  return (
    <>
      <div aria-hidden className="kw-watermark" />
      {hidden && (
        <button type="button" className="kw-shield" onClick={() => setHidden(false)}>
          🔒 KELSON · View only. Tap here to continue.
        </button>
      )}
    </>
  );
}
