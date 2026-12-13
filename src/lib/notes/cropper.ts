/**
 * Small drag-to-crop box over a photo, with no dependencies, so it works in the app and the
 * standalone test page. Drag a corner to resize, drag inside to move. Values are fractions (0–1)
 * of the photo, so they apply to the full-size image.
 */
export type Crop = { x: number; y: number; w: number; h: number };
export const FULL: Crop = { x: 0, y: 0, w: 1, h: 1 };
const MIN = 0.08;

export function createCropper(host: HTMLElement, src: string, start: Crop = { x: 0.03, y: 0.03, w: 0.94, h: 0.94 }) {
  let crop = { ...start };
  host.style.position = "relative";
  host.style.touchAction = "none";
  host.style.userSelect = "none";
  const img = document.createElement("img");
  img.src = src;
  img.alt = "Photo to crop";
  img.draggable = false;
  img.style.cssText = "display:block;width:100%;max-height:70vh;object-fit:contain";
  const box = document.createElement("div");
  box.style.cssText = "position:absolute;border:2px solid #1f6f5c;box-shadow:0 0 0 9999px rgba(0,0,0,.45);cursor:move";
  host.replaceChildren(img, box);
  const corners = (["nw", "ne", "sw", "se"] as const).map((c) => {
    const h = document.createElement("div");
    h.dataset.corner = c;
    h.style.cssText = `position:absolute;width:28px;height:28px;border-radius:50%;background:#fff;border:3px solid #1f6f5c;${c[0] === "n" ? "top" : "bottom"}:-15px;${c[1] === "w" ? "left" : "right"}:-15px`;
    box.appendChild(h);
    return h;
  });

  // Box is placed over the area the image actually covers (object-fit: contain may letterbox it).
  function area() {
    const r = img.getBoundingClientRect();
    const hr = host.getBoundingClientRect();
    const k = Math.min(r.width / (img.naturalWidth || 1), r.height / (img.naturalHeight || 1));
    const w = (img.naturalWidth || 1) * k;
    const h = (img.naturalHeight || 1) * k;
    return { left: r.left - hr.left + (r.width - w) / 2, top: r.top - hr.top + (r.height - h) / 2, w, h, absLeft: r.left + (r.width - w) / 2, absTop: r.top + (r.height - h) / 2 };
  }
  function draw() {
    const a = area();
    Object.assign(box.style, { left: `${a.left + crop.x * a.w}px`, top: `${a.top + crop.y * a.h}px`, width: `${crop.w * a.w}px`, height: `${crop.h * a.h}px` });
  }
  img.onload = draw;
  const ro = new ResizeObserver(draw);
  ro.observe(host);

  let drag: { mode: string; px: number; py: number; c: Crop } | null = null;
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  box.addEventListener("pointerdown", (e) => {
    const t = e.target as HTMLElement;
    drag = { mode: t.dataset.corner ?? "move", px: e.clientX, py: e.clientY, c: { ...crop } };
    box.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  box.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const a = area();
    const dx = (e.clientX - drag.px) / a.w;
    const dy = (e.clientY - drag.py) / a.h;
    const c = drag.c;
    if (drag.mode === "move") {
      crop = { ...c, x: clamp(c.x + dx, 0, 1 - c.w), y: clamp(c.y + dy, 0, 1 - c.h) };
    } else {
      let { x, y } = c;
      let x2 = c.x + c.w;
      let y2 = c.y + c.h;
      if (drag.mode.includes("w")) x = clamp(c.x + dx, 0, x2 - MIN);
      if (drag.mode.includes("e")) x2 = clamp(x2 + dx, x + MIN, 1);
      if (drag.mode.includes("n")) y = clamp(c.y + dy, 0, y2 - MIN);
      if (drag.mode.includes("s")) y2 = clamp(y2 + dy, y + MIN, 1);
      crop = { x, y, w: x2 - x, h: y2 - y };
    }
    draw();
  });
  const end = () => (drag = null);
  box.addEventListener("pointerup", end);
  box.addEventListener("pointercancel", end);
  void corners;

  return {
    getCrop: () => ({ ...crop }),
    destroy() {
      ro.disconnect();
      host.replaceChildren();
    },
  };
}
