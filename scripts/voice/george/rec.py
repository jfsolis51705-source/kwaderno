"""Record lines in George's voice (Kokoro bm_george) with onnxruntime. Usage: python3 rec.py lines.json outdir"""
import hashlib, json, os, re, subprocess, sys, unicodedata, wave
import numpy as np, onnxruntime as ort
from g2p import phonemes
HERE = os.path.dirname(os.path.abspath(__file__))
VOC = json.load(open(os.path.join(HERE, "kokoro-onnx/src/kokoro_onnx/config.json")))["vocab"]
V = np.load(os.path.join(HERE, "voices-v1.0.bin"))["bm_george"]
S = ort.InferenceSession(os.path.join(HERE, "kokoro-v1.0.onnx"), providers=["CPUExecutionProvider"])
INP = {i.name: i for i in S.get_inputs()}
TOK = "input_ids" if "input_ids" in INP else "tokens"
def norm(s):
    s = unicodedata.normalize("NFD", str(s or "").lower()); s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", " ", s)).strip()
def synth(text, speed=0.95):
    ids = [VOC[c] for c in phonemes(text) if c in VOC][:510]
    if not ids: return None
    sp = np.array([speed], dtype=np.float32) if INP["speed"].type == "tensor(float)" else np.array([1], dtype=np.int32)
    return S.run(None, {TOK: np.array([[0, *ids, 0]], dtype=np.int64), "style": V[len(ids)], "speed": sp})[0].squeeze()
def save(audio, mp3):
    wav = mp3[:-4] + ".wav"; a = np.clip(audio, -1, 1)
    with wave.open(wav, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes((a * 32767).astype(np.int16).tobytes())
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-ac", "1", "-b:a", "48k", mp3], check=True); os.remove(wav)
if __name__ == "__main__":
    lines = json.load(open(sys.argv[1])); out = sys.argv[2]; os.makedirs(out + "/voice", exist_ok=True); exact = {}
    for i, line in enumerate(dict.fromkeys(l.strip() for l in lines if l.strip())):
        key = norm(line)[:160]
        if not key: continue
        name = "g" + hashlib.sha1(key.encode()).hexdigest()[:9]; mp3 = f"{out}/voice/{name}.mp3"
        if not os.path.exists(mp3):
            a = synth(line)
            if a is None: continue
            save(a, mp3)
        exact[key] = f"voice/{name}.mp3"
    json.dump({"exact": exact}, open(out + "/pack_add.json", "w"), ensure_ascii=False)
    print("recorded", len(exact))
