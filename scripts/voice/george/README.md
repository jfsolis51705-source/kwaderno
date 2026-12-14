# George voice: J.A.R.V.I.S. learns every new line (free)

The Mobius console collects each sentence it can't yet say in George's voice (db `mobius/voice-missing`).
These scripts record them with the free Kokoro model (`bm_george`, British English, speed 0.95), offline,
standard library + numpy + onnxruntime only. No paid service.

Setup in a fresh workspace (all downloads from GitHub):

    cd scripts/voice/george
    git clone -q --depth 1 https://github.com/hexgrad/misaki            # British lexicon (gb_gold / gb_silver)
    git clone -q --depth 1 https://github.com/thewh1teagle/kokoro-onnx  # phoneme vocab (config.json)
    curl -sLO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
    curl -sLO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin

Record: `python3 rec.py lines.json out` → `out/voice/g<hash>.mp3` + `out/pack_add.json` (keys = the page's vnorm()).
Then add the clips to the console's `voice/` folder and merge `pack_add.json` into `voice/pack.json` → `exact`.
Names KIKO, KELSON, JARVIS, utang… are in `g2p.py` → `NAMES`; add a word there if George says it wrong.
