#!/usr/bin/env python3
"""KELSON text reader (owner, 2026-12-24: "Printed text and neat writing: PP-OCR"): fetch the pinned reader files for the site.

PP-OCRv3 text finder + reader (PaddleOCR models, Apache-2.0) as converted to ONNX by RapidOCR (Apache-2.0, the
rapidocr_onnxruntime 1.2.3 wheel on PyPI), run on the phone by ONNX Runtime Web 1.17.3 (MIT, the npm package).
Every download is checked against its SHA-256 below; the reader's letter list is taken out of the model itself.

Usage: python3 fetch.py <out dir>     (publish <out> as gh-pages ai/ppocr/; never commit it to main)
Needs: onnxruntime (Python) to read the letter list from the model."""
import hashlib, io, json, os, sys, tarfile, urllib.request, zipfile

PINS = {
    "wheel": ("https://files.pythonhosted.org/packages/b7/ef/0df9a58310895ab357f85df67935af6a8fb98f0965c7476cee6fcb966a7e/"
              "rapidocr_onnxruntime-1.2.3-py3-none-any.whl", "c707d3a6eb72d13119afe9602d3cc36d8b2a4a4d74e9575cf1b0e67ed6a27819"),
    "ort": ("https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.17.3.tgz", "030e82b5f637a4246d83597a011822353b7f7db683958c27c12f9d33643879bd"),
    "lic_paddle": ("https://raw.githubusercontent.com/PaddlePaddle/PaddleOCR/release/2.6/LICENSE", "ff6311c56c1b22c9209c96cc8afc16da91c24ee55a15e14ebc46fe1960dbd856"),
    "lic_rapid": ("https://raw.githubusercontent.com/RapidAI/RapidOCR/main/LICENSE", "3e0af25fdd06aa9586ae97adb00ea927ebe5a3805ac77d2d3a81ce5f55693333"),
    "lic_ort": ("https://raw.githubusercontent.com/microsoft/onnxruntime/v1.17.3/LICENSE", "2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c"),
}


def get(key):
    url, sha = PINS[key]
    data = urllib.request.urlopen(url, timeout=120).read()
    got = hashlib.sha256(data).hexdigest()
    if got != sha: sys.exit(f"{key}: SHA-256 {got} is not the pinned {sha}")
    return data


def main(out):
    os.makedirs(out, exist_ok=True)
    put = lambda name, data: open(os.path.join(out, name), "wb").write(data)
    whl = zipfile.ZipFile(io.BytesIO(get("wheel")))
    det = whl.read("rapidocr_onnxruntime/models/ch_PP-OCRv3_det_infer.onnx")
    rec = whl.read("rapidocr_onnxruntime/models/ch_PP-OCRv3_rec_infer.onnx")
    put("det.onnx", det); put("rec.onnx", rec)
    import onnxruntime  # the letter list lives in the model's own metadata
    keys = onnxruntime.InferenceSession(os.path.join(out, "rec.onnx")).get_modelmeta().custom_metadata_map["character"]
    put("keys.txt", keys.encode("utf-8"))
    tgz = tarfile.open(fileobj=io.BytesIO(get("ort")), mode="r:gz")
    for f in ["ort.wasm.min.js", "ort-wasm-simd.wasm", "ort-wasm.wasm"]:
        put(f, tgz.extractfile("package/dist/" + f).read())
    put("LICENSE-PaddleOCR.txt", get("lic_paddle")); put("LICENSE-RapidOCR.txt", get("lic_rapid")); put("LICENSE-onnxruntime.txt", get("lic_ort"))
    put("NOTICE.txt", b"KELSON text reader files, unchanged copies:\n"
        b"- det.onnx, rec.onnx: PP-OCRv3 text detection and recognition models (PaddleOCR, Apache-2.0), ONNX conversion from\n"
        b"  rapidocr_onnxruntime 1.2.3 (RapidOCR, Apache-2.0). keys.txt: the letter list stored inside rec.onnx.\n"
        b"- ort.wasm.min.js, ort-wasm-simd.wasm, ort-wasm.wasm: ONNX Runtime Web 1.17.3 (Microsoft, MIT).\n")
    files = {f: hashlib.sha256(open(os.path.join(out, f), "rb").read()).hexdigest() for f in sorted(os.listdir(out)) if f != "manifest.json"}
    json.dump({"name": "ppocr-v3-ort1.17.3", "files": files}, open(os.path.join(out, "manifest.json"), "w"), indent=1)
    print("wrote", out, {f: os.path.getsize(os.path.join(out, f)) for f in files})


if __name__ == "__main__":
    if len(sys.argv) != 2: sys.exit(__doc__)
    main(sys.argv[1])
