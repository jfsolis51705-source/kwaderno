"""Pack Silero VAD's 16 kHz weights (MIT) for Live talk's own reader (scripts/offline-edition/live-ear.js).
Usage: pip download silero-vad==6.2.0 --no-deps; unzip it; python3 pack_vad.py <silero_vad_16k_op15.onnx> <out.bin>
Every weight table becomes int8 with one scale per row; biases stay float32. Needs onnx and numpy."""
import sys, numpy as np, onnx
from onnx import numpy_helper as nh
src, dst = sys.argv[1:3]
I = {t.name: nh.to_array(t) for t in onnx.load(src).graph.initializer}
names = ["model.encoder.%d.reparam_conv.%s" % (i, k) for i in range(4) for k in ("weight", "bias")] + ["model.decoder.rnn." + k for k in ("weight_ih", "weight_hh", "bias_ih", "bias_hh")] + ["model.decoder.decoder.2.weight", "model.decoder.decoder.2.bias"]
out = b""
for n in names:
    a = I[n].astype("float32")
    if a.ndim == 1: out += a.tobytes(); continue
    f = a.reshape(a.shape[0], -1); s = np.maximum(abs(f).max(1), 1e-9) / 127
    q = np.round(f / s[:, None]).astype("int8").tobytes(); out += s.astype("float32").tobytes() + q + b"\0" * (-len(q) % 4)
open(dst, "wb").write(out); print(dst, len(out), "bytes")
