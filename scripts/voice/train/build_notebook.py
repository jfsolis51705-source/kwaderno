"""Builds kelson_voice_train.ipynb: a free-GPU notebook (Kaggle or Colab) that teaches KELSON its own Tagalog or Indonesian voice.
Our scripts are copied into the notebook, so it needs nothing from this repository. Run: python3 build_notebook.py"""
import json, os
H = os.path.dirname(os.path.abspath(__file__)); V = os.path.join(H, "..")
md = lambda t: {"cell_type": "markdown", "metadata": {}, "source": t}
code = lambda t: {"cell_type": "code", "metadata": {}, "execution_count": None, "outputs": [], "source": t}
wf = lambda name, path: code(f"%%writefile {name}\n" + open(path, encoding="utf-8").read())
cells = [
 md("# KELSON voice: teach our own Tagalog / Bahasa Indonesia voice (free GPU)\n"
    "1. **Kaggle**: New Notebook → File → Import → this file. Settings → Accelerator **GPU T4**, Internet **on**. (Colab: Runtime → Change runtime type → T4 GPU.)\n"
    "2. Set `LANG` below (`tl` = Tagalog, `id` = Bahasa Indonesia) and **Run all**. It saves progress, so you can continue in a new session.\n"
    "3. At the end, download `kelson_<LANG>.onnx` and `kelson_<LANG>.onnx.json`. That is the whole voice: after this, nothing from the teachers is needed.\n\n"
    "**Teachers (used only during training):** read speech from FLEURS-R (Google, CC BY 4.0) and the Piper training code (MIT), starting from the public-domain LJSpeech voice. "
    "Pronunciation comes from KELSON's own pronouncers."),
 code("LANG = 'tl'          # 'tl' Tagalog or 'id' Bahasa Indonesia\nGENDER = 'female'    # keep one gender so the voice stays consistent\nEXTRA_EPOCHS = 400   # about 4–6 hours on a T4; more = better\n"),
 code("!nvidia-smi -L"),
 code("%%bash\nset -e\n[ -d piper ] || git clone -q --depth 1 https://github.com/rhasspy/piper.git\npip -q install -e piper/src/python\ncd piper/src/python && bash build_monotonic_align.sh >/dev/null && cd -\npip -q install datasets soundfile phonemizer espeakng_loader huggingface_hub\n"),
 wf("tl_g2p.py", os.path.join(V, "tl_g2p.py")), wf("id_g2p.py", os.path.join(V, "id_g2p.py")),
 wf("fleurs_to_ljspeech.py", os.path.join(H, "fleurs_to_ljspeech.py")), wf("make_dataset.py", os.path.join(H, "make_dataset.py")), wf("speak_piper.py", os.path.join(V, "speak_piper.py")),
 code("!python fleurs_to_ljspeech.py --lang $LANG --gender $GENDER --out data_$LANG\n!python make_dataset.py --lang $LANG --data data_$LANG --train train_$LANG"),
 code("# starting point: Piper's LJSpeech voice (public-domain recordings, MIT-licensed checkpoints)\n"
      "from huggingface_hub import list_repo_files, hf_hub_download\nimport torch\n"
      "files = [f for f in list_repo_files('rhasspy/piper-checkpoints', repo_type='dataset') if f.startswith('en/en_US/ljspeech/') and f.endswith('.ckpt')]\n"
      "pick = sorted(files, key=lambda f: ('medium' not in f, f))[0]; print('base:', pick)\n"
      "BASE = hf_hub_download('rhasspy/piper-checkpoints', pick, repo_type='dataset')\n"
      "start = torch.load(BASE, map_location='cpu')['epoch']; MAX_EPOCHS = start + EXTRA_EPOCHS; print('epochs', start, '→', MAX_EPOCHS)"),
 code("import glob, os\nprev = sorted(glob.glob(f'train_{LANG}/lightning_logs/*/checkpoints/*.ckpt'), key=os.path.getmtime)\nRESUME = prev[-1] if prev else BASE; print('resume from', RESUME)\n"
      "!python -m piper_train --dataset-dir train_$LANG --accelerator gpu --devices 1 --batch-size 24 --validation-split 0.0 --num-test-examples 0 --max_epochs $MAX_EPOCHS --resume_from_checkpoint \"$RESUME\" --checkpoint-epochs 25 --precision 32 --quality medium"),
 code("import glob, os, shutil\nlast = sorted(glob.glob(f'train_{LANG}/lightning_logs/*/checkpoints/*.ckpt'), key=os.path.getmtime)[-1]; print(last)\n"
      "!python -m piper_train.export_onnx \"$last\" kelson_$LANG.onnx\nshutil.copy(f'train_{LANG}/config.json', f'kelson_{LANG}.onnx.json')"),
 code("from IPython.display import Audio\nline = {'tl': 'Magandang hapon po! Ayos lang ako, salamat sa pagtanong. Kumusta ang benta mo ngayon?', 'id': 'Selamat sore! Penjualan hari ini sepi, tapi besok bisa lebih baik.'}[LANG]\n"
      "!python speak_piper.py kelson_$LANG.onnx $LANG \"{line}\" sample_$LANG.wav\nAudio(f'sample_{LANG}.wav')"),
 md("Download **kelson_LANG.onnx**, **kelson_LANG.onnx.json** and **sample_LANG.wav** (Kaggle: Output panel; Colab: Files panel) and send them back. KELSON then records every reply with this voice and can speak live, offline."),
]
nb = {"cells": cells, "metadata": {"kernelspec": {"name": "python3", "display_name": "Python 3"}, "accelerator": "GPU"}, "nbformat": 4, "nbformat_minor": 5}
json.dump(nb, open(os.path.join(H, "kelson_voice_train.ipynb"), "w", encoding="utf-8"), ensure_ascii=False, indent=1); print("ok", len(cells), "cells")
