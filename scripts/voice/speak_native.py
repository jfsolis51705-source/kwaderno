"""Record Tagalog / Bahasa Indonesia lines with the free Kokoro voices, reading our own pronunciation (phonemes) instead of spelling."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tl_g2p, id_g2p, kokoro_onnx
from kokoro_onnx import Kokoro
VOCAB = set(json.load(open(os.path.join(os.path.dirname(kokoro_onnx.__file__), "config.json")))["vocab"].keys())
_K = None
def engine(model, voices):
    global _K
    _K = _K or Kokoro(model, voices); return _K
def ipa(text, lang): p = tl_g2p.to_ipa(text) if lang == "tl" else id_g2p.to_ipa(text); return "".join(ch for ch in p if ch in VOCAB)
def speak(text, lang, voice, model, voices, speed=0.95):
    k = engine(model, voices); p = ipa(text, lang)
    return k.create(p, voice=voice, speed=speed, is_phonemes=True)
