// src/lib/notes/preprocess.ts
var MAX_SIDE = 1600;
function enhanceForHandwriting(rgba) {
  const n = rgba.length / 4;
  const gray = new Uint8ClampedArray(n);
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const g = Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]);
    gray[i] = g;
    hist[g]++;
  }
  const pct = (p) => {
    let acc = 0;
    for (let v = 0; v < 256; v++) if ((acc += hist[v]) >= n * p) return v;
    return 255;
  };
  const lo = pct(0.02);
  const hi = Math.max(lo + 1, pct(0.98));
  const scale = 255 / (hi - lo);
  for (let i = 0; i < n; i++) {
    const v = (gray[i] - lo) * scale;
    rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = v;
    rgba[i * 4 + 3] = 255;
  }
  return rgba;
}
async function preparePhoto(file2, crop = { x: 0, y: 0, w: 1, h: 1 }) {
  const bmp = await createImageBitmap(file2, { imageOrientation: "from-image" });
  const sx = Math.round(crop.x * bmp.width);
  const sy = Math.round(crop.y * bmp.height);
  const sw = Math.max(1, Math.round(crop.w * bmp.width));
  const sh = Math.max(1, Math.round(crop.h * bmp.height));
  const k = Math.min(1, MAX_SIDE / Math.max(sw, sh));
  const width = Math.round(sw * k);
  const height = Math.round(sh * k);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, width, height);
  bmp.close();
  const img2 = ctx.getImageData(0, 0, width, height);
  enhanceForHandwriting(img2.data);
  ctx.putImageData(img2, 0, 0);
  const preview = await new Promise((res, rej) => canvas.toBlob((b) => b ? res(b) : rej(new Error("Could not read the photo")), "image/jpeg", 0.85));
  return { image: { data: img2.data, width, height }, preview };
}

// src/lib/notes/cropper.ts
var FULL = { x: 0, y: 0, w: 1, h: 1 };
var MIN = 0.08;
function createCropper(host, src, start = { x: 0.03, y: 0.03, w: 0.94, h: 0.94 }) {
  let crop = { ...start };
  host.style.position = "relative";
  host.style.touchAction = "none";
  host.style.userSelect = "none";
  const img2 = document.createElement("img");
  img2.src = src;
  img2.alt = "Photo to crop";
  img2.draggable = false;
  img2.style.cssText = "display:block;width:100%;max-height:70vh;object-fit:contain";
  const box = document.createElement("div");
  box.style.cssText = "position:absolute;border:2px solid #1f6f5c;box-shadow:0 0 0 9999px rgba(0,0,0,.45);cursor:move";
  host.replaceChildren(img2, box);
  const corners = ["nw", "ne", "sw", "se"].map((c) => {
    const h = document.createElement("div");
    h.dataset.corner = c;
    h.style.cssText = `position:absolute;width:28px;height:28px;border-radius:50%;background:#fff;border:3px solid #1f6f5c;${c[0] === "n" ? "top" : "bottom"}:-15px;${c[1] === "w" ? "left" : "right"}:-15px`;
    box.appendChild(h);
    return h;
  });
  function area() {
    const r = img2.getBoundingClientRect();
    const hr = host.getBoundingClientRect();
    const k = Math.min(r.width / (img2.naturalWidth || 1), r.height / (img2.naturalHeight || 1));
    const w2 = (img2.naturalWidth || 1) * k;
    const h = (img2.naturalHeight || 1) * k;
    return { left: r.left - hr.left + (r.width - w2) / 2, top: r.top - hr.top + (r.height - h) / 2, w: w2, h, absLeft: r.left + (r.width - w2) / 2, absTop: r.top + (r.height - h) / 2 };
  }
  function draw() {
    const a = area();
    Object.assign(box.style, { left: `${a.left + crop.x * a.w}px`, top: `${a.top + crop.y * a.h}px`, width: `${crop.w * a.w}px`, height: `${crop.h * a.h}px` });
  }
  img2.onload = draw;
  const ro = new ResizeObserver(draw);
  ro.observe(host);
  let drag = null;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  box.addEventListener("pointerdown", (e) => {
    const t = e.target;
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
  const end = () => drag = null;
  box.addEventListener("pointerup", end);
  box.addEventListener("pointercancel", end);
  void corners;
  return {
    getCrop: () => ({ ...crop }),
    destroy() {
      ro.disconnect();
      host.replaceChildren();
    }
  };
}

// ../notes-test/src/main.ts
var $ = (id) => document.getElementById(id);
var status = $("status");
var bar = $("bar");
var out = $("out");
var img = $("preview");
var dl = $("download");
var take = $("take");
var pick = $("pick");
var stop = $("stop");
var copy = $("copy");
var cam = $("cam");
var file = $("file");
var FLAG = "kw-note-reader-downloaded";
var worker = null;
var current = "";
function setStatus(t) {
  status.textContent = t;
}
function w() {
  if (worker) return worker;
  worker = new Worker("./worker.js", { type: "module" });
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === "progress") {
      bar.style.width = `${m.total ? Math.round(m.loaded / m.total * 100) : 3}%`;
      setStatus(`Getting the reader ready\u2026 ${(m.loaded / 1e9).toFixed(2)} of ${(m.total / 1e9).toFixed(2)} GB`);
    } else if (m.type === "ready") {
      localStorage.setItem(FLAG, "1");
      bar.style.width = "100%";
      setStatus("Reader ready. Works offline from now on.");
      dl.hidden = true;
      take.disabled = pick.disabled = false;
    } else if (m.type === "partial" && m.id === current) out.value = m.text;
    else if (m.type === "done" && m.id === current) {
      out.value = m.text;
      setStatus(`Read in ${(m.ms / 1e3).toFixed(1)} s (image detail ${m.budget}). [?] = word it could not read.`);
      stop.hidden = true;
      take.disabled = pick.disabled = false;
      copy.hidden = false;
    } else if (m.type === "error") {
      setStatus(`Error: ${m.message}`);
      stop.hidden = true;
      take.disabled = pick.disabled = false;
      dl.disabled = false;
    }
  };
  return worker;
}
var send = (m, t = []) => w().postMessage(m, t);
function download() {
  navigator.storage?.persist?.().catch(() => {
  });
  dl.disabled = true;
  setStatus("Starting the reader\u2026");
  send({ type: "load" });
}
var cropStep = $("crop");
var cropHost = $("crophost");
var cropper = null;
var pickedFile = null;
var pickedUrl = "";
function onPhoto(f) {
  if (!f) return;
  pickedFile = f;
  pickedUrl = URL.createObjectURL(f);
  take.disabled = pick.disabled = true;
  cropStep.hidden = false;
  cropper = createCropper(cropHost, pickedUrl);
  setStatus("Drag the box around the writing, then tap Read this part.");
}
function closeCrop() {
  cropper?.destroy();
  cropper = null;
  cropStep.hidden = true;
  URL.revokeObjectURL(pickedUrl);
}
$("readcrop").onclick = () => {
  const c = cropper?.getCrop() ?? FULL;
  const f = pickedFile;
  closeCrop();
  readPhoto(f, c);
};
$("readfull").onclick = () => {
  const f = pickedFile;
  closeCrop();
  readPhoto(f, FULL);
};
$("cancelcrop").onclick = () => {
  closeCrop();
  take.disabled = pick.disabled = false;
  setStatus("Reader ready.");
};
async function readPhoto(f, crop) {
  copy.hidden = true;
  out.value = "";
  setStatus("Cleaning up the photo\u2026");
  const { image, preview } = await preparePhoto(f, crop);
  img.src = URL.createObjectURL(preview);
  img.hidden = false;
  current = crypto.randomUUID();
  setStatus("Reading the page\u2026 (first words can take a little while)");
  stop.hidden = false;
  send({ type: "read", id: current, image }, [image.data.buffer]);
}
dl.onclick = download;
take.onclick = () => cam.click();
pick.onclick = () => file.click();
cam.onchange = () => {
  onPhoto(cam.files?.[0]);
  cam.value = "";
};
file.onchange = () => {
  onPhoto(file.files?.[0]);
  file.value = "";
};
stop.onclick = () => send({ type: "stop" });
copy.onclick = () => navigator.clipboard.writeText(out.value).then(() => setStatus("Copied."));
(async () => {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {
  });
  const gpu = navigator.gpu;
  const adapter = gpu ? await gpu.requestAdapter().catch(() => null) : null;
  if (!adapter) {
    setStatus("This browser can't run the offline reader (no WebGPU). Use Chrome on Android, or Safari on iOS 26+.");
    dl.disabled = true;
    return;
  }
  if (localStorage.getItem(FLAG)) download();
  else setStatus("Download the reader once (about 3 GB, use Wi-Fi).");
})();
