# What KELSON owns, copies and rents

Open-source code and open data can be copied and kept, as long as each licence's conditions are followed. Proprietary services can't be copied; we replace them with parts we own.

## Copied and kept here (open source)

| Folder | What it does in KELSON | Licence | What the licence asks of us |
|---|---|---|---|
| `tensorflow-tfjs-4.22.0/` | Runs the LVM neural network (Aquarius) on the phone | Apache 2.0 (Google LLC) | Keep the licence header in the file; note any changes |
| `tesseract-5.1.1/` | Reads logbook handwriting offline (with `lang/eng.traineddata.gz`) | Apache 2.0 | Keep `LICENSE` beside it |
| `zxing-0.21.3/` | Reads barcodes and QR codes | Apache 2.0 | Keep `zxing-library.LICENSE` beside it |

Apache 2.0 allows commercial use, changes and private copies. It is not AGPL.

## Open data copied into `data/open-products/`

Open Food Facts products for the Philippines and Indonesia: barcode, name, brand, size, categories and the front-photo link.
- Database: Open Database Licence (ODbL). Internal use is fine. If KELSON publishes a database built from it, that database must also be shared under ODbL, with credit to Open Food Facts.
- Photos: CC BY-SA. Show "Photo: Open Food Facts" wherever a photo is shown (the app already does).

## Ours (written by KELSON)

The app and Super Admin, the 3 text engines, the Customer and Owner AI models and their training code (`ai-model/`), the LVM engines Virgo, Libra and Aquarius, the metrics, the checked shelf dataset and labels, KELSON Brain, the web portal code, the Android Pay Alert app.

## Rented (proprietary, can't be copied) and what replaces it

| Rented | Our replacement | Status |
|---|---|---|
| claude.ai platform: hosting, shared database, sign-in, photo storage | Supabase backend (`drizzle/`, `src/server/`) and our own hosting | Backend built and tested, not yet connected to the apps |
| KELSON AI (the outside AI) | Open-weight models we can run and fine-tune: Qwen-VL in `ai-service` (`paddle_qwen` provider); Gemini as a backup | Provider built; model not downloaded (several GB, needs a GPU server) |
| The LVM's outside teacher | Our own trained detector from checked shelf photos | Needs a few thousand checked photos |

## Kept outside git (too large)

- Kokoro narration voice (`kokoro-v1.0.onnx`, `voices-v1.0.bin`, Apache 2.0): keep a copy in Google Drive or Git LFS.
- Open-weight AI models: download to the AI server when it exists.
