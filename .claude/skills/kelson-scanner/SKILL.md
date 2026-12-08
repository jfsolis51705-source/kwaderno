---
name: kelson-scanner
description: Debug, test and improve the KELSON offline logbook/handwriting scanner (page cleanup, Tesseract, the TrOCR handwriting reader, KELSON Pen, product matching, and the "Check the words" / "Check the lines" review steps). Use when a scanned page reads wrong, a sample sheet isn't recognised, or any scanner or logbook-engine code changes.
---

# KELSON scanner: how it reads a page, and how to work on it

All reading happens **on the phone, offline**. No photo, text or letter shape is sent to any AI or server.
The only network use is a **one-time download** of the reader files: Tesseract from the scanner site, and the
optional handwriting reader (22 MB of files from the scanner site plus 63 MB of model from huggingface.co).
Keep it that way: never add a call to an online AI or OCR service in this pipeline.

## Where the code is

| Stage | Code (master copy in `demo/kwaderno-mvp.html`) | Published copy |
|---|---|---|
| Logbook engine: all stages below except KELSON Pen | `<script id="kwLogbook">` | gh-pages `logbook.js` |
| KELSON Pen (sample sheets, writer's digits, letter fixer) | `<script id="kwPen">` | gh-pages `pen.js`, `kelson_brain/web/kelson-pen.js` |
| Scanner screens, camera, barcode | — (scanner only) | gh-pages `index.html`, `app.js` |
| Offline cache | — | gh-pages `sw.js` (`CACHE`, `READER_CACHE`) |
| Reader files | `vendor/tesseract-5.1.1/` | gh-pages `vendor/tesseract/`, `vendor/hw/` |
| The app's own photo button | `readLogbook()` in the app (runs the engine **headless** via `window.__kwscanApi`) | built into `app/` by `scripts/offline-edition/build.py` |

**Edit only `demo/kwaderno-mvp.html`.** Then copy the engines out with
`python3 scripts/scanner/sync.py <gh-pages checkout>`. It writes `logbook.js` and `pen.js` and refreshes
`kelson_brain/web/kelson-pen.js`. After any change to a scanner file, bump `CACHE` in gh-pages `sw.js`
(`kwscan-vNN`), or phones keep the old copy. Don't bump `READER_CACHE`: it holds the big reader files across updates.

## The pipeline, stage by stage (functions in `kwLogbook`)

1. **Sample sheet check**: `readPage()` first runs `kwPen.learnSheet(img)`. If it looks like an A–Z / 0–10 sheet
   (`ok`, or 10–13 numbers and 24–58 letters), it **asks** before saving. The page is not read as a logbook.
2. **Image cleanup**: `cleanPage()` straightens the page (`skewAngle`, `rotate`) and removes the long printed
   ruled lines from the ink map (`inkMap`). It returns `bw` (black & white) and `gray` (contrast-stretched). No OCR happens here.
3. **Tesseract** (`reader()`, `readGroups()`, Tesseract.js 5.1.1, `eng`):
   - First read: `bw` with psm 6.
   - If the page is **printed** (≥ 12 lines with average conf ≥ 70), stop there.
   - Otherwise read twice more: `gray` with psm 6, then `gray` with psm 4.
   - Lines from all readings are grouped by height position (`< hMed * 0.55` apart = same line).
4. **Handwriting reader**: `hwReader()` / `hwLines()`. TrOCR-small-handwritten (Xenova, q8, pinned `HW_REV`) via
   Transformers.js 3.7.6. It runs **only** when the page is not printed, the owner downloaded it (`kwscan-hw-ready`),
   and the engine isn't headless.
   - It crops one line from Tesseract's word boxes and leaves out the quantity column.
   - Lines with conf < 25, fewer than 4 letters, or a crop smaller than 20×8 px (or aspect < 1.5) are skipped.
   - Settings: `num_beams: 3`, `max_new_tokens: 32`, 30 s per line.
   - An output much longer than Tesseract's line is a made-up sentence and is dropped.
   - The result is **added** as one more candidate line (`hw2: true`, conf 45). It never replaces the others.
4b. **KELSON AI (Android app only)**: `aiReader()` / `aiRead()` / `aiPlace()`. Gemma 4 E2B on the phone's CPU
   (`android-app/ai/`, reached as `window.kwAI` through `scripts/offline-edition/ai-bridge.js`). Used only when the
   owner installed it (Settings → KELSON AI) and the page is not printed; the browser, the scanner site and tests have
   no `window.kwAI` and keep the usual path.
   - `aiRead()` reads the whole photo (≤ 1600 px) with the `AI_PAGE` prompt: one `name | qty` line each, or `NONE`.
   - When it read lines, the 2nd and 3rd Tesseract looks and TrOCR are skipped; if it read nothing, they run as usual.
   - `aiPlace()` runs **after** `qtyColumn()` and **adds** each line (`ai: true`, conf 75) to the text reader's group
     that has the same number-column quantity and reads most alike (order-keeping pairing, pair score > 0.5); else to
     the unclaimed group right where it should sit; else a new group between its neighbours. Nothing is overwritten.
   - In `buildRows()`: an AI line keeps its own quantity unless the number column is a sure (not soft) reading, and
     when ≥ 2 AI rows exist, text-reader rows it didn't confirm need conf ≥ 60 (or a sure product) to stay.
5. **Quantity column**: `qtyColumn()` reads each number cell with `kwPen.readNumber()`, using the writer's own
   digits plus digit shapes. Corrected digits are learned by `learnDigits()` (last 6 per digit).
6. **Line parsing**: `parseLine()` gives qty · name · amount.
   - Brand numbers are repaired (`£55` → `555`).
   - A size like `155g` stays in the name.
   - On stock pages, the last small integer is the quantity.
7. **Product matching** (`buildRows()`):
   - `match()` / `scoresFor()` against the store's products; learned corrections win.
   - `assignPage()` gives each line its own product, with brand and product-line tie-breaks.
   - `gs1Names` / `gs1Top` / `gs1Page` check the offline product list (`gs1/ph.json`, `gs1/id.json`). Foreign
     prefix penalty 0.15, the store's own country first, and a page-brand repair for garbled line starts.
8. **Review — the owner always checks before anything is saved:**
   - **Step 1 of 2 · Check the words** (`textStep()`, `#lbWords`): plain text beside the zoomable photo. Edited
     text is parsed again and learned (`learnHandwriting`).
   - **Step 2 of 2 · Check the lines** (`review()`, `#lbRows`, `#lbAllGuess`): product, qty and amount per line,
     then send to KELSON (`send()`, or kept pending while offline).

KELSON Pen's letter fixer `fixLines()` (maxConf 75, minScore 0.62, minMargin 0.04) is used **only** by the app's
older fallback reading in `readLogbook()`, not by the engine above. Wiring it into stage 3 is an open
improvement. Measure it before and after with the page test.

## Tests (run them after every scanner change)

Needs node with Playwright. If the repo's Playwright can't find its browser, set `PW_CHROMIUM` to a Chromium
binary. `<site>` is a gh-pages checkout after `sync.py`.

```bash
python3 scripts/scanner/make-sheets.py /tmp/sheets
```
```bash
node scripts/scanner/sheettest.js <site> /tmp/sheets/syn_pairs.jpg=52 /tmp/sheets/syn_lower.jpg=26
```
```bash
HW_MODELS=<local model dir> node scripts/scanner/pagetest.js <site> on <page photo>
```
```bash
KR_TEST=<kr_test> KR_MODEL=<gemma .gguf> KR_MMPROJ=<mmproj .gguf> node scripts/scanner/aipagetest.js <site> <page photo>
```
```bash
scripts/mvptest/harness/run.sh
```

- `sheettest.js` takes `image=letters`: 26, 52 or 54 letters, or `0` for "a photo that is not a sheet".
- `pagetest.js` with `off` = Tesseract only. Compare `on` and `off` on the same photo and note the time each takes.
  Reference so far: on a real 5-line stock page, `on` got 5/5 products in ~27 s, `off` 3/5 in ~12 s.
- `aipagetest.js` stands the phone's KELSON AI in with `kr_test` (built by `android-app/ai/build.sh`), same core.
  Reference (4-core computer, not a phone): two real 5-line pages, 5/5 lines and 5/5 quantities each, ~25 s total
  (model read ~10.6 s); `off` on the same page: 5 lines but 3 wrong products.
- The MVP harness suite `kelsonai.js` checks the chat, the chat photo and the Settings card with a fake KELSON AI.
- The MVP harness covers the app side (`kwlog`, `lboffline`, `quickscan`, …).
- **Real photos of people's handwriting or stores never go in the repo** (it is public). Keep them in a private
  folder and pass their paths to the tests.

## Debugging a bad read: find the first stage that went wrong

1. **Words wrong in Step 1?** Look at `__kwLogbookTest.page.groups` (pagetest prints them):
   - Is the line missing from every reading? Then it's cleanup or Tesseract: check `bw` (`__kwLogbookTest.cleanPage`)
     for broken strokes or leftover ruled lines.
   - Is a line found but garbled? Compare the `[HW]` line with Tesseract's.
2. **Words right but product wrong in Step 2?** It's matching. Use `__kwLogbookTest.gs1Top(text)` and `parseLine`,
   and check the store catalog (`setCatalog`) and learned pairs.
3. **Quantity wrong?** Look at `qtyColumn` / `readNumber` and the writer's digits (`kwscan-hand-learned`).
4. **Sample sheet not recognised?** Debug `kwPen._letters(kwPen._ink(img, 1600))`:
   - Rows of tiny boxes = broken strokes.
   - A row far above or below = cable, cloth or logo (the on-paper ring test, block gap `H * 3.5`).
   - A separate **cluster** of rows far from the list (gap > max(120, 4 × median row gap), y on the 0–1000 scale): shadow,
     page edge or the shirt under the notebook. `buildRows` keeps the topmost cluster with ≥ 2 rows of conf ≥ 40 as the
     list and drops another cluster only if none of its rows is clear (conf ≥ 50, KELSON AI or learned) and its mean conf
     is < 35. Tested on two real pages × (text reader / + handwriting reader) × (GS1 / store list): junk rows 12 → 2,
     no correct row lost; KELSON AI path unchanged.
   - A row short by 1–2 = letters written touching (pair splitting: `halves()`, the "stands alone between big gaps" rule).

## Rules when improving it

- Keep the stages separate: cleanup makes pictures, readers make candidate text, KELSON Pen works on letter and
  digit shapes, matching picks products, review lets the person decide. Don't mix them in one function.
- A new reader **adds candidates**. It never silently overwrites another reader's text or the person's edits.
- Never auto-save a reading. Both review steps stay, and a sample sheet is saved only after the person confirms.
- Confidence thresholds are tuned on real pages. Change one only with a before/after run on the sheet and page
  tests, and say what moved.
- Known limits, stated honestly in anything user-facing:
  - TrOCR reads one line at a time, so a line Tesseract never found (blur, very dark) is lost.
  - It was trained on English handwriting, so Tagalog and Indonesian names can come out as English-looking words.
  - It runs in the scanner only, not in the app's headless photo button.
- New libraries: free and on-device only, no AGPL. Pin the exact version or revision, keep the LICENSE beside the
  files, and serve them from the scanner site (or a pinned model revision) so they can be cached offline.
