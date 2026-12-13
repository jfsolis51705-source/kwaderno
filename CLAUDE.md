@AGENTS.md

# KELSON / KWADERNO: working rules

## What is where

- `src/`, `drizzle/`, `backend/`: the Next.js merchant app with a Postgres backend (see README). Follow AGENTS.md.
- `demo/kwaderno-mvp.html`: the **single-file KELSON app** (store app, chat, reports, scanner engines). It is the
  master copy of the scanner engines:
  - `<script id="kwLogbook">`: logbook reading engine;
  - `<script id="kwPen">`: KELSON Pen.
- **gh-pages branch** = the scanner site and the offline app:
  - `index.html`, `app.js`: scanner screens and barcode;
  - `logbook.js`, `pen.js`: copies of the two engines;
  - `sw.js`: offline cache;
  - `vendor/tesseract/`, `vendor/hw/`: reader files;
  - `app/`: offline app build.
- `scripts/offline-edition/`: builds `app/` (`build.py`), plus `shim.js` (phone bridges, e.g. native text-to-speech).
- `android-app/`: the APK wrapper (`build.sh`, `MainActivity.java`, `KelsonAI.java`, `BubbleService.java` = the helper
  over other apps, fed by `window.KelsonBubble`: item names and counts only); `android-app/ai/`: KELSON AI,
  the optional on-phone model reader (llama.cpp + Gemma 4 E2B, see its README).
- `scripts/scanner/`: scanner tools (`sync.py`, `make-sheets.py`, `sheettest.js`, `pagetest.js`, `aipagetest.js`).
- `scripts/mvptest/harness/`: daily headless test suites for the app.
- `admin-terminal/`: the Super Admin desktop terminal and its Gemma 4 desktop kit (start scripts);
  `make-installers.py <out>` builds the installers for gh-pages `/admin/`: the Windows setup wizard
  `KELSON-Super-Admin-Setup.exe` (NSIS, `installer.nsi`), a Windows .bat and a Mac/Linux .sh.
- `.claude/skills/kelson-scanner/SKILL.md`: **read it before touching the scanner.** It has the full pipeline,
  the thresholds and how to debug.

## Product rules (always)

- The repo is **public**: no real store names, owners, phone numbers, GPS, survey photos, or photos of people's
  handwriting. No secrets or API keys anywhere. Keep personal emails out of code.
- Owner and personal data are owner-only. Customer names are never shared.
- Follow Philippine and Indonesian law (data privacy, consumer and lending rules).
- User-visible text: say "KELSON" / "KELSON AI". Don't name the AI vendor behind it, and no fintech brand names.
  No brand impersonation.
- Free tools only, no AGPL. Pin exact versions and keep each LICENSE beside vendored files.
- Don't overclaim: anything not built yet is labelled "Next".
- Don't commit build artifacts to the main branch. The gh-pages branch *is* the build output, and only ships what
  the site needs.

## Scanner rules (logbook and handwriting)

- **Offline and on-device only.** No online AI, OCR or vision API in the reading pipeline. Network use is limited to
  one-time downloads of pinned reader files (Tesseract from the site; TrOCR library from the site and model from
  huggingface.co at the pinned `HW_REV`; KELSON AI's Gemma files from huggingface.co at the pinned `REV` in
  `KelsonAI.java`, SHA-256 checked). After that it must work in airplane mode.
- **Exception, for now (owner's decision): KELSON AI scan study.** In the claude.ai app only, receipts and logbook
  pages are read online by KELSON AI first (`readReceiptAI`, `readLogbookAI`), with the phone reader running beside it.
  Rules: a one-time notice before the first online read; a Settings switch (`kw-scanai`) that stops every online read;
  no photo kept; the study note (`store/scanstudy`, owner only) keeps both readings, the confirmed products, each
  reader's score and KELSON AI's reading ideas, so the offline reader can learn to match it. Both review steps stay.
  The scanner site stays fully offline. The APK and the offline edition stay fully offline **unless the owner saves their
  own online reading key** in Settings ("KELSON AI online reading", `onlineKeyCard`; owner's decision): then `shim.js`
  offers `sample` through that key (key kept in the phone's IndexedDB `keys` store, never synced or in code; photos
  shrunk to ~1600 px; no photo kept). Off by default; removing the key turns it off. The card warns that a free key's
  uploads may be used by the service, so real stores need a paid key. Test: `scripts/offline-edition/onlinetest.js`.
  **KELSON reading server (owner's decision):** a phone signed in to its KELSON account, with no own key, sends logbook
  and receipt photos to the `kw-read` function (`backend/supabase/functions/kw-read`), which reads them with KELSON AI
  and returns only the text. Photos only (no chat), ~1600 px, at most 2; nothing kept but a usage log (account, time,
  ok, ms, tokens: migration 0008, `kw_read_usage()` for the Super Admin); 40 reads per account and 1500 in total per day.
  The API key is the project secret `ANTHROPIC_API_KEY`, set by the owner in the Supabase dashboard; without it the
  phone stays offline. The same one-time notice and Settings switch apply. Test: `scripts/offline-edition/servertest.js`.
  **Super Admin "Claude AI" switch (owner's decision):** one switch (`kw_settings.claude_on`, migration 0009), in the
  Super Admin desktop terminal (`admin-terminal/`, served at gh-pages `/admin/`) and in the phone app (Settings →
  Super Admin terminal, admins only). Off: `kw-read` and `kw-admin-ai` stop, phones read with their own on-phone KELSON
  AI, and the terminal answers with Gemma 4 on the Super Admin's computer (desktop kit: llama.cpp b12826 + the same
  pinned Gemma 4 E2B file, SHA-256 checked, listening on 127.0.0.1 only). The terminal and the switch are owner-only, so
  they may name Claude and Gemma 4; store-facing text still says KELSON AI. Tests: `admin-terminal/terminaltest.js`, `admin-terminal/signintest.js` (Google, email link, reset).
- **Keep the stages separate.** One concern per function; pass data forward and don't reach back:
  1. image cleanup (`cleanPage`): pictures only, no OCR;
  2. text reading (`reader`/`readGroups` Tesseract, `hwReader`/`hwLines` TrOCR, `aiRead`/`aiPlace` KELSON AI on the
     Android app): candidate lines only;
  3. KELSON Pen (`kwPen.*`): letter and digit shapes from the writer's own sample;
  4. parsing and product matching (`parseLine`, `match`, `assignPage`, `gs1*`): picks products, never reads pixels;
  5. review UI (`textStep` = "Check the words", `review` = "Check the lines"): the person decides.
- A reader **adds candidate lines** (e.g. `hw2: true`). It never overwrites another reader's text or the
  person's edits.
- **Nothing is saved without the person's check.** Both review steps stay, and sample sheets are saved only after
  a confirm.
- The handwriting reader is opt-in (≈90 MB, button on the scanner camera screen), skipped for printed pages and in
  the headless app engine.
- **Edit the engines only in `demo/kwaderno-mvp.html`**, then run `python3 scripts/scanner/sync.py <gh-pages dir>`,
  then bump `CACHE` in gh-pages `sw.js`. Never hand-edit `logbook.js`/`pen.js`: they would drift apart.
- Change a confidence threshold only with a before/after test run, and report the numbers.
- Speed matters on cheap phones: say how long a change makes a page read (e.g. TrOCR ≈27 s vs ≈12 s per page).

## Testing

- Scanner (after `sync.py`; set `PW_CHROMIUM` if the repo's Playwright can't find its browser):
  - `python3 scripts/scanner/make-sheets.py /tmp/sheets`
  - `node scripts/scanner/sheettest.js <site> /tmp/sheets/syn_pairs.jpg=52 /tmp/sheets/syn_lower.jpg=26`
  - `HW_MODELS=<local model dir> node scripts/scanner/pagetest.js <site> on|off <photo>`: compare `on` and `off`.
  - `KR_TEST=… KR_MODEL=… KR_MMPROJ=… node scripts/scanner/aipagetest.js <site> <photo>`: the KELSON AI path.
- App: `scripts/mvptest/harness/run.sh` (one line per suite: pass, fail, error or timeout). Next.js:
  `npm test`, `npm run lint`, `npm run typecheck`.
- Real photos used for testing stay in a private folder outside the repo.
- Report results as they are: say which tests ran, what failed, and what wasn't run.
