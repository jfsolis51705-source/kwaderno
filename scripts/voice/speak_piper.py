"""Speak Tagalog / Bahasa Indonesia with KELSON's own trained voice (a Piper/VITS .onnx file), fully offline.
Text → our pronouncer (tl_g2p / id_g2p) → Piper symbol ids → onnxruntime → 22,050 Hz audio. No espeak-ng, no network.
Usage: python3 speak_piper.py voice.onnx tl "Magandang hapon po!" out.wav"""
import json, os, sys, wave
import numpy as np, onnxruntime as ort
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "train"))
from make_dataset import ipa_of, to_ids

class Voice:
    def __init__(self, onnx_path):
        self.cfg = json.load(open(onnx_path + ".json", encoding="utf-8")); self.sess = ort.InferenceSession(onnx_path, providers=["CPUExecutionProvider"])
        self.sr = self.cfg["audio"]["sample_rate"]; self.inputs = {i.name for i in self.sess.get_inputs()}
    def speak(self, text, lang, length_scale=None):
        ids = to_ids(ipa_of(text, lang), self.cfg["phoneme_id_map"], __import__("collections").Counter()); inf = self.cfg.get("inference", {})
        feed = {"input": np.array([ids], dtype=np.int64), "input_lengths": np.array([len(ids)], dtype=np.int64),
                "scales": np.array([inf.get("noise_scale", 0.667), length_scale or inf.get("length_scale", 1.0), inf.get("noise_w", 0.8)], dtype=np.float32)}
        if "sid" in self.inputs: feed["sid"] = np.array([0], dtype=np.int64)
        return self.sess.run(None, feed)[0].squeeze()

def save(audio, sr, path):
    a = np.clip(audio / max(1e-6, np.abs(audio).max()) * 0.9, -1, 1); w = wave.open(path, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((a * 32767).astype(np.int16).tobytes()); w.close()

if __name__ == "__main__":
    v = Voice(sys.argv[1]); a = v.speak(sys.argv[3], sys.argv[2]); save(a, v.sr, sys.argv[4]); print(f"{len(a) / v.sr:.2f} s → {sys.argv[4]}")
