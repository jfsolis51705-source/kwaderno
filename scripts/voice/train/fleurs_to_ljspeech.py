"""Step 1 (on the free GPU notebook): turn Google's FLEURS-R read speech (CC BY 4.0) into a voice-training folder.
Tagalog = config fil_ph, Bahasa Indonesia = id_id. One voice gender is kept so the new voice stays consistent.
Output: <out>/wavs/*.wav (22,050 Hz mono 16-bit) + <out>/metadata.csv (file|text) + ATTRIBUTION.txt
Usage: python fleurs_to_ljspeech.py --lang tl --gender female --out data_tl"""
import argparse, csv, os, re
import numpy as np, soundfile as sf
from datasets import load_dataset, Audio

CFG = {"tl": "fil_ph", "id": "id_id"}

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--lang", choices=CFG, required=True); ap.add_argument("--gender", choices=("female", "male", "any"), default="female")
    ap.add_argument("--out", required=True); ap.add_argument("--min-sec", type=float, default=1.0); ap.add_argument("--max-sec", type=float, default=15.0)
    a = ap.parse_args(); os.makedirs(f"{a.out}/wavs", exist_ok=True); n = 0; secs = 0.0
    with open(f"{a.out}/metadata.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, delimiter="|")
        for split in ("train", "validation", "test"):
            ds = load_dataset("google/fleurs-r", CFG[a.lang], split=split, trust_remote_code=True).cast_column("audio", Audio(sampling_rate=22050))
            for ex in ds:
                if a.gender != "any" and ex.get("gender") not in (None, ("female" if a.gender == "female" else "male"), 1 if a.gender == "female" else 0): continue
                y = np.asarray(ex["audio"]["array"], dtype=np.float32); d = len(y) / 22050
                if not a.min_sec <= d <= a.max_sec: continue
                text = re.sub(r"\s+", " ", (ex.get("raw_transcription") or ex["transcription"]).replace("|", " ")).strip()
                if not text: continue
                name = f"{a.lang}_{split}_{ex['id']}_{n}"; sf.write(f"{a.out}/wavs/{name}.wav", y / max(1e-6, np.abs(y).max()) * 0.95, 22050, subtype="PCM_16")
                w.writerow([name, text]); n += 1; secs += d
    open(f"{a.out}/ATTRIBUTION.txt", "w").write("Speech: FLEURS-R (Google), CC BY 4.0, https://huggingface.co/datasets/google/fleurs-r\n")
    print(f"{n} clips, {secs / 3600:.2f} hours")

if __name__ == "__main__":
    main()
