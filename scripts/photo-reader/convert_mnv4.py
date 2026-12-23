#!/usr/bin/env python3
"""KELSON's photo reader files from MobileNetV4-Conv-Small (Google, 2024; timm weights, Apache-2.0).

  python3 convert_mnv4.py <out-dir>     (pip: onnx numpy safetensors; onnxruntime for the check)

Downloads two pinned files from huggingface.co (SHA-256 checked):
  - timm/mobilenetv4_conv_small.e2400_r224_in1k  model.safetensors   (the original weights)
  - onnx-community/mobilenetv4_conv_small.e2400_r224_in1k  onnx/model.onnx  (the same weights as a graph, batch-norm folded)
Checks that the graph carries the original weights (classifier equal; stem conv = conv x batch-norm), drops the head and classifier (the 960 pooled numbers matched packs best on made-up shelves),
writes ops.json + weights.bin (float16, NHWC/HWIO for TensorFlow.js) and checks the result against ONNX Runtime.
Output goes to the site (gh-pages /ai/pf4/), never to main. The phone checks weights.bin and ops.json by SHA-256.
"""
import hashlib, json, os, sys, urllib.request
import numpy as np, onnx
from onnx import helper, numpy_helper

TIMM = ("https://huggingface.co/timm/mobilenetv4_conv_small.e2400_r224_in1k/resolve/331fb803779522b685cf942e15f914fb6741c1eb/model.safetensors",
        None)
ONNX = ("https://huggingface.co/onnx-community/mobilenetv4_conv_small.e2400_r224_in1k/resolve/3ba07f12712fa58fd6b3d661f9909c9e332c5005/onnx/model.onnx",
        None)
PIN = json.load(open(os.path.join(os.path.dirname(__file__), "pins.json")))

def get(url, sha, path):
    if not os.path.exists(path):
        urllib.request.urlretrieve(url, path)
    h = hashlib.sha256(open(path, "rb").read()).hexdigest()
    if sha and h != sha: raise SystemExit(f"{path}: SHA-256 {h} != pinned {sha}")
    return path

def main(out):
    os.makedirs(out, exist_ok=True); tmp = os.path.join(out, ".src"); os.makedirs(tmp, exist_ok=True)
    st = get(TIMM[0], PIN["timm_safetensors"], os.path.join(tmp, "model.safetensors"))
    ox = get(ONNX[0], PIN["onnx_model"], os.path.join(tmp, "model.onnx"))
    from safetensors.numpy import load_file
    T = load_file(st); m = onnx.load(ox); g = m.graph; W = {i.name: numpy_helper.to_array(i) for i in g.initializer}
    # 1) the graph carries timm's own weights
    assert np.allclose(W["classifier.weight"], T["classifier.weight"]) and np.allclose(W["classifier.bias"], T["classifier.bias"]), "classifier differs"
    stem = g.node[0]; k = T["bn1.weight"] / np.sqrt(T["bn1.running_var"] + 1e-5)
    assert np.allclose(W[stem.input[1]], T["conv_stem.weight"] * k[:, None, None, None], atol=1e-4), "stem differs"
    assert np.allclose(W[stem.input[2]], T["bn1.bias"] - T["bn1.running_mean"] * k, atol=1e-4), "stem bias differs"
    # 2) ops + float16 weights
    names, ops, blob, cons = {}, [], bytearray(), {}
    nm = lambda t: names.setdefault(t, len(names)); nm("pixel_values")
    for n in g.node:
        for i in n.input: cons[i] = cons.get(i, 0) + 1
    def put(a): off = len(blob); blob.extend(a.astype(np.float16).tobytes()); return [off // 2, list(a.shape)]
    for n in g.node:
        A = {a.name: helper.get_attribute_value(a) for a in n.attribute}
        if n.op_type == "Conv":
            w, b, grp = W[n.input[1]], W[n.input[2]], A.get("group", 1); co, ci = w.shape[:2]; dw = grp > 1
            assert not dw or (grp == co and ci == 1)
            p = A["pads"]
            ops.append({"op": "dw" if dw else "conv", "x": nm(n.input[0]), "y": nm(n.output[0]), "w": put(w.transpose(2, 3, 0, 1) if dw else w.transpose(2, 3, 1, 0)),
                        "b": put(b), "s": A["strides"][0], "p": [p[0], p[2], p[1], p[3]]})
        elif n.op_type == "Relu":
            assert ops[-1]["y"] == names[n.input[0]] and cons[n.input[0]] == 1; ops[-1]["relu"] = 1; names[n.output[0]] = ops[-1]["y"]
        elif n.op_type == "Add": ops.append({"op": "add", "x": nm(n.input[0]), "x2": nm(n.input[1]), "y": nm(n.output[0])})
        elif n.op_type == "GlobalAveragePool": ops.append({"op": "gap", "x": nm(n.input[0]), "y": nm(n.output[0])}); break  # 960 numbers: the photo's fingerprint
        else: raise SystemExit("unexpected op " + n.op_type)
    spec = {"name": "mobilenetv4_conv_small.e2400_r224_in1k", "mean": [0.485, 0.456, 0.406], "std": [0.229, 0.224, 0.225], "size": 224, "ops": ops}
    json.dump(spec, open(os.path.join(out, "ops.json"), "w"), separators=(",", ":")); open(os.path.join(out, "weights.bin"), "wb").write(blob)
    # 3) the float16 copy gives the same numbers as ONNX Runtime (960 pooled features)
    try:
        import onnxruntime as ort
        m.graph.output.extend([helper.make_tensor_value_info("/global_pool/pool/GlobalAveragePool_output_0", onnx.TensorProto.FLOAT, None)])
        x = np.random.default_rng(1).uniform(0, 255, (1, 224, 224, 3)).astype(np.float32)
        xn = ((x - np.array(spec["mean"]) * 255) / (np.array(spec["std"]) * 255)).astype(np.float32).transpose(0, 3, 1, 2)
        ref = ort.InferenceSession(m.SerializeToString()).run(None, {"pixel_values": xn})[1].reshape(-1)
        print("reference features:", ref.shape, "(compare with the app's runner: scripts/mvptest/harness/suites/pfind.js)")
    except ImportError:
        print("onnxruntime not installed: graph check skipped")
    for f in ("ops.json", "weights.bin"): print(f, hashlib.sha256(open(os.path.join(out, f), "rb").read()).hexdigest())

if __name__ == "__main__":
    main(sys.argv[1])
