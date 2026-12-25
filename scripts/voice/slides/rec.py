"""Record the chat's how-to slides in the App Tour narrator voice (Kokoro am_michael, en-us, speed 1.0), offline.
Needs the files of scripts/voice/george (see its README). Lines come from the app: window.__kwSlideLines() (English).
Usage: python3 rec.py lines.json <out>  →  <out>/v/<fnv8(line)>.mp3 (the same name the app's slideVoiceUrls asks for)"""
import json, os, re, subprocess, sys, wave
GEORGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "george")
sys.path.insert(0, GEORGE); cwd = os.getcwd(); os.chdir(GEORGE)
import numpy as np, g2p, rec  # noqa: E402
g2p.D.clear()
for f in ("misaki/misaki/data/us_silver.json", "misaki/misaki/data/us_gold.json"):
    for k, v in json.load(open(f)).items():
        if isinstance(v, dict): v = v.get("DEFAULT") or next((x for x in v.values() if x), None)
        if v: g2p.D[k] = v
for k in list(g2p.NAMES): g2p.NAMES[k] = g2p.NAMES[k].replace("Q", "O")
rec.V = np.load(os.path.join(GEORGE, "voices-v1.0.bin"))["am_michael"]
os.chdir(cwd)
def fnv8(t):  # same as the app's fnv8 (FNV-1a 32 over UTF-16 code units)
    b, x = t.encode("utf-16-le"), 0x811c9dc5
    for k in range(0, len(b), 2):
        x ^= int.from_bytes(b[k:k + 2], "little"); x = (x * 0x01000193) & 0xffffffff
    return "%08x" % x
def spoken(t):  # what is said: no emoji or arrows, words for symbols
    t = t.replace("→", ", then ").replace("¼ ½", "a quarter, a half").replace("+1", "plus one").replace(" / ", " or ").replace("🎤", "the mic")
    t = re.sub(r"[\U0001F000-\U0001FFFF\u2600-\u27BF\uFE0F]", "", t).replace('"', "")
    return re.sub(r"\s+", " ", t).strip()
if __name__ == "__main__":
    lines, out = json.load(open(sys.argv[1])), sys.argv[2]; os.makedirs(out + "/v", exist_ok=True); n = 0
    for line in lines:
        mp3 = f"{out}/v/{fnv8(line)}.mp3"
        if os.path.exists(mp3): continue
        a = np.clip(rec.synth(spoken(line), 1.0), -1, 1); wav = mp3[:-4] + ".wav"
        with wave.open(wav, "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes((a * 32767).astype(np.int16).tobytes())
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-ac", "1", "-b:a", "56k", mp3], check=True); os.remove(wav); n += 1
    print("recorded", n, "of", len(lines))
