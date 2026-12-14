# KELSON's own Tagalog & Bahasa Indonesia voice — free, offline

**Goal:** a voice that speaks fluent Tagalog and Indonesian, runs on the phone with no internet, and owes nothing to anyone
once it is trained. Teachers are used only during training, then removed.

| Teacher (training only) | What it gives | Licence |
|---|---|---|
| FLEURS-R read speech (`fil_ph`, `id_id`) | real Filipino / Indonesian speakers | CC BY 4.0 (credit Google in the app's About) |
| Piper training code | the VITS trainer | MIT |
| Piper LJSpeech checkpoint | a head start (it already knows how to make speech) | public-domain recordings, MIT checkpoints |
| KELSON pronouncers (`tl_g2p.py`, `id_g2p.py`) | how each word is said | ours |

**What we keep:** `kelson_tl.onnx` + `kelson_tl.onnx.json` (and the same for `id`), roughly 60 MB each. Nothing else.

## Steps
1. Upload `kelson_voice_train.ipynb` to Kaggle (free GPU, about 30 h/week) or Colab, choose a T4 GPU, set `LANG`, and run all.
2. Training takes about 4–6 h for `EXTRA_EPOCHS = 400`. It saves every 25 epochs and continues in a new session.
3. Download the `.onnx` + `.onnx.json` and the sample `.wav`, then send them back.
4. Here: `python3 scripts/voice/speak_piper.py kelson_tl.onnx tl "Magandang hapon po!" out.wav` records any line offline.
   Next, all the app's recorded replies are re-made with it, and the same model can speak live in the browser (onnxruntime-web).

## What was checked here (no GPU in this container)
- **Pronouncers vs Piper's symbol table:** 140 Tagalog and 110 Indonesian answers from the 100 store questions, plus the drills, came out with no missing symbols.
- **Offline speaking code (`speak_piper.py`):** works end to end with Piper's small test model, in Tagalog and Indonesian.
- **Notebook scripts:** work when copied flat into one folder, as the notebook does.
- **Not run here: the training itself.** It needs a GPU, and Piper's build step needs permission. The first run on Kaggle may need small dependency fixes.

`build_notebook.py` rebuilds the notebook from these files.
