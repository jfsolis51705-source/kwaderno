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
async function preparePhoto(file2) {
  const bmp = await createImageBitmap(file2, { imageOrientation: "from-image" });
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const width = Math.round(bmp.width * k);
  const height = Math.round(bmp.height * k);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  const img2 = ctx.getImageData(0, 0, width, height);
  enhanceForHandwriting(img2.data);
  ctx.putImageData(img2, 0, 0);
  const preview = await new Promise((res, rej) => canvas.toBlob((b) => b ? res(b) : rej(new Error("Could not read the photo")), "image/jpeg", 0.85));
  return { image: { data: img2.data, width, height }, preview };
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
async function onPhoto(f) {
  if (!f) return;
  take.disabled = pick.disabled = true;
  copy.hidden = true;
  out.value = "";
  setStatus("Cleaning up the photo\u2026");
  const { image, preview } = await preparePhoto(f);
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
