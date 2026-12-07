# Third-party code in KELSON / Mobius — what's ours, what isn't, and how it's locked

| Mobius part | What it does | Our code | Third-party engine (open source) |
|---|---|---|---|
| Mobius Scan | Barcode reading, offline lookup from the store's own inventory, grocery pop-up | Camera loop, counting, lookup, pop-up, history | ZXing 0.21.3 (Apache-2.0) decodes the stripes; the browser's own BarcodeDetector where available |
| Mobius Reader | Logbook and receipt reading, matching lines to products, learning from fixes | Page cleanup, line merging, product matching, handwriting memory, say/type backup | Tesseract.js 5.1.1 + core 5.1.1 + eng 1.0.0 language data (Apache-2.0) reads the letters |
| Mobius Aquarius | Trains the shelf neural network in the browser | Training plan, data, tuning, history | TensorFlow.js 4.22.0 (Apache-2.0) does the math |
| Mobius Vision (LVM) | Reads shelf photos: boxes, products, facings | Boxes, counting, review, learning | TensorFlow.js 4.22.0 (Apache-2.0) |
| KELSON AI brain, Mobius guide, Subject engine | Answers, learning, 5% online cap | All ours (no libraries) | — |

## How the third-party files are kept safe (7 Dec 2026)
1. **Checked against the official release.** Every library file we serve was compared byte for byte with the package
   downloaded from npm: all 9 matched (ZXing, Tesseract script + worker + 2 cores, TensorFlow.js).
2. **Locked by fingerprint (SHA-384).** The app and the scanner only run the exact official file. A changed copy —
   hacked CDN, tampered cache, man-in-the-middle — is refused before it runs. Tested: the official files load; a copy with
   one extra line is refused for ZXing, TensorFlow.js and Tesseract (script and worker).
   - zxing umd/index.min.js `sha384-BzBxP10ZE72aitqj5UMmUsbKFliP/DZqA8Wq+BNNhlIJDGoEd1tpkMYXOg9+n6sB`
   - tf.min.js 4.22.0 `sha384-vE8hbVJ4lezako5rlvE7bY0BVzWlFhZncPlckrqNwcUQpVtgbENTgZ8TBbnPjZre`
   - tesseract.min.js 5.1.1 `sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F`
   - tesseract worker.min.js 5.1.1 `sha384-zxn+VqofFzXpH99dUb3fa4ywoSBQJPy6/6oEaJHPlblZXr53a0g1Jl6720vgSzB7`
3. **Pinned versions, no auto-updates.** A new version is only used after it is checked and its fingerprint added here.

## Not locked yet (Next)
- Tesseract's core engine (WebAssembly) and the English language file are loaded by the reader's worker, where a
  fingerprint can't be attached. They are pinned versions; the scanner serves its own copies. Next: check them in our own
  code before handing them to the worker.

## Why not rewrite these engines ourselves
ZXing, Tesseract and TensorFlow.js are large, widely used and publicly reviewed. A home-made rewrite would read worse
and would not be safer: the risk is a *changed* copy, and the fingerprint lock removes that risk. What we can own is
being built where it pays off (next: our own EAN-13/EAN-8/UPC-A decoder for grocery barcodes, keeping ZXing only for QR).
