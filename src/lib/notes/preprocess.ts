/**
 * Prepares a notebook photo for the reader: fixes rotation from the camera, shrinks it to a
 * size the model can use, turns it grayscale and stretches the contrast so faint pencil or
 * ballpen strokes stand out from the paper.
 */
import type { Crop } from "./cropper";

export const MAX_SIDE = 1600;

/** Grayscale + contrast stretch between the 2nd and 98th brightness percentiles (in place). */
export function enhanceForHandwriting(rgba: Uint8ClampedArray) {
  const n = rgba.length / 4;
  const gray = new Uint8ClampedArray(n);
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const g = Math.round(0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]);
    gray[i] = g;
    hist[g]++;
  }
  const pct = (p: number) => {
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

export async function preparePhoto(file: Blob, crop: Crop = { x: 0, y: 0, w: 1, h: 1 }) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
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
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, width, height);
  bmp.close();
  const img = ctx.getImageData(0, 0, width, height);
  enhanceForHandwriting(img.data);
  ctx.putImageData(img, 0, 0);
  const preview = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Could not read the photo"))), "image/jpeg", 0.85));
  return { image: { data: img.data, width, height }, preview };
}
