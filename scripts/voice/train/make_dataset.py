"""Step 2: write Piper's training files using KELSON's own pronouncers (tl_g2p for Tagalog, id_g2p for Indonesian),
not espeak-ng (which has no Tagalog). Every phoneme must exist in Piper's standard symbol table.
Output: <train>/config.json + <train>/dataset.jsonl (+ normalised audio cache made with piper_train's own helper)
Usage: python make_dataset.py --lang tl --data data_tl --train train_tl"""
import argparse, csv, json, os, sys
from collections import Counter
_HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [_HERE, os.path.join(_HERE, "..")]  # works in the repo and when copied flat into a notebook

PAD, BOS, EOS = "_", "^", "$"

def ipa_of(text, lang):
    if lang == "tl":
        import tl_g2p; return tl_g2p.to_ipa(text)
    import id_g2p; return id_g2p.to_ipa(text)

def to_ids(ipa, id_map, missing):
    """Piper's layout: ^ then each phoneme followed by the pad, then $"""
    ids = list(id_map[BOS]) + list(id_map[PAD])
    for ph in ipa:
        if ph not in id_map: missing[ph] += 1; continue
        ids += list(id_map[ph]) + list(id_map[PAD])
    return ids + list(id_map[EOS])

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--lang", choices=("tl", "id"), required=True); ap.add_argument("--data", required=True); ap.add_argument("--train", required=True)
    ap.add_argument("--map-from", help="a Piper voice .onnx.json whose phoneme_id_map to use (default: piper_phonemize.get_espeak_map())")
    ap.add_argument("--no-audio", action="store_true", help="only check the text side (no piper_train needed)")
    a = ap.parse_args(); os.makedirs(a.train, exist_ok=True)
    if a.map_from: id_map = json.load(open(a.map_from, encoding="utf-8"))["phoneme_id_map"]; n_sym = max(i for v in id_map.values() for i in v) + 1
    else:
        from piper_phonemize import get_espeak_map, get_max_phonemes; id_map, n_sym = get_espeak_map(), get_max_phonemes()
    if not a.no_audio:
        from piper_train.norm_audio import cache_norm_audio, make_silence_detector
        det = make_silence_detector(); cache = os.path.join(a.train, "cache"); os.makedirs(cache, exist_ok=True)
    missing, n = Counter(), 0
    with open(os.path.join(a.data, "metadata.csv"), encoding="utf-8") as f, open(os.path.join(a.train, "dataset.jsonl"), "w", encoding="utf-8") as out:
        for name, text in csv.reader(f, delimiter="|"):
            ipa = ipa_of(text, a.lang); ids = to_ids(ipa, id_map, missing); wav = os.path.join(a.data, "wavs", name + ".wav")
            row = {"text": text, "audio_path": wav, "speaker": None, "speaker_id": None, "phonemes": list(ipa), "phoneme_ids": ids}
            if not a.no_audio: norm, spec = cache_norm_audio(wav, cache, det, 22050); row.update(audio_norm_path=str(norm), audio_spec_path=str(spec))
            out.write(json.dumps(row, ensure_ascii=False) + "\n"); n += 1
    json.dump({"dataset": f"kelson_{a.lang}", "audio": {"sample_rate": 22050, "quality": "medium"}, "espeak": {"voice": "id" if a.lang == "id" else "kelson-tl"}, "language": {"code": a.lang},
               "inference": {"noise_scale": 0.667, "length_scale": 1, "noise_w": 0.8}, "phoneme_type": "espeak", "phoneme_map": {}, "phoneme_id_map": id_map, "num_symbols": n_sym,
               "num_speakers": 1, "speaker_id_map": {}, "piper_version": "1.0.0", "kelson": {"g2p": "tl_g2p" if a.lang == "tl" else "id_g2p"}}, open(os.path.join(a.train, "config.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"{n} utterances; missing symbols: {dict(missing) or 'none'}")

if __name__ == "__main__":
    main()
