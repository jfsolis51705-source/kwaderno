@AGENTS.md

# KELSON / KWADERNO: working rules

## What is where

- `src/`, `drizzle/`, `backend/`: the Next.js merchant app with a Postgres backend (see README). Follow AGENTS.md.
- `demo/kwaderno-mvp.html`: the **single-file KELSON app** (store app, chat, reports, Scanner: Receipt Scan,
  Bills Scan, Text Scan).
- **gh-pages branch** = the barcode scanner site and the offline app:
  - `index.html`, `app.js`: barcode scanner screens;
  - `sw.js`: offline cache (bump `CACHE` on every site change);
  - `app/`: offline app build.
- `scripts/offline-edition/`: builds `app/` (`build.py`), plus `shim.js` (phone bridges, e.g. native text-to-speech).
- `android-app/`: the APK wrapper (`build.sh`, `MainActivity.java`, `KelsonAI.java`, `BubbleService.java` = the helper
  over other apps, fed by `window.KelsonBubble`: item names and counts only); `android-app/ai/`: KELSON AI,
  the optional on-phone model reader (llama.cpp + Gemma 4 E2B, see its README).
- **Phone updates by itself:** app screens via `Updater.java` (site `app/update.json`; checked at start, on return to the app
  (max every 20 min) and every 3 h; used at once when the person comes back after 3+ min, else "Update"). The APK via
  `ApkUpdate.java`: `publish_apk.py <apk> <gh-pages> <code> <name>` writes `apk/KELSON.apk` + `apk/latest.json`; the phone
  downloads on Wi-Fi only, checks SHA-256 and package/version, and hands it to Android's installer (the first time the owner
  allows "install unknown apps" and taps Install; once KELSON installed itself, Android 12+ updates it while it is closed).
  Raise `VCODE` and publish the APK with every APK build.
  `Updater.java` downloads each changed file as `<file>?v=<version>` (APK 44+): the site's web cache keeps files ~10 minutes, and
  without it a phone that checked right after a publish got the new list with old files, failed the SHA-256 check and waited 20+
  minutes (owner's report 2026-12-16: "no update"). Avoid several site publishes within 10 minutes for phones on APK ≤43.
- **Download page (owner, 2026-12-22: "download links broken"):** gh-pages `get/index.html` = one page with the 3 APKs (store, Demo, Super
  Admin), version and size from each `latest.json`, a `?v=<code>` address per version, SHA-256, and first-install steps. `sw.js` never
  handles APK, installer or `latest.json`/`update.json` requests (only `/apk/` was skipped before, so the Demo and Super Admin APKs went
  through the offline cache). Share `https://shop.kelsonstore.workers.dev/get/` (Cloudflare updates after a `main` push) or the github.io `/get/`.
- **Two web apps (owner, 2026-12-23: "i want real and 1 for demo"; "make sure webapp and app apk the same and link to super admin"):** gh-pages
  `app/` = the real KELSON web app, `demo/` = KELSON Demo web app, both from the same `build.py` as the APKs' screens (`build.py <gh>/demo <ai> <seed> demo`
  adds `edition-demo.js`: Demo edition, every localStorage key and IndexedDB name prefixed `demo`, own offline cache `kelson-demo-*`, installs as
  "KELSON Demo"). Real web accounts use the same KELSON sign-in, so they show in the Super Admin's Accounts like phone accounts. A computer (mouse, no
  touch-only screen, window ≥1024 px) opens in the desktop layout; a picked layout is kept. Links: `https://shop.kelsonstore.workers.dev/app/` and `/demo/`.
  Test: `scripts/offline-edition/webeditions.js`.
- **POS terminals (owner, 2026-12-23: "1 POS terminal Real, 1 POS terminal Real demo just like mvp, also linked to super admin"):** gh-pages `pos/`
  (`build.py … pos`, "KELSON POS") and `pos-demo/` (`build.py … pos-demo`, "KELSON Demo POS", Demo edition, shares `demo/`'s storage) = the same app with
  `window.__kwPosTerm`: once the store is set up, every visit starts in the locked POS (hold 🔒 unlocks for that visit). Their lock is `kw-poslock-term`
  (`PLK`), so `app/` and `demo/` on the same site are never locked; the store data are shared with them. The real POS signs in to the same KELSON account
  (Super Admin → Accounts); the demo POS sends nothing. Test: `scripts/offline-edition/posterminal.js`.
- **Every edition gets every change (owner, 2026-12-23: "demo and real app and setup exe make sure all received update every time i change something"):**
  after any app change run `sh scripts/offline-edition/publish_all.sh <gh-pages> <ai> [seed]`: it rebuilds `app/`, `demo/`, `pos/`, `pos-demo/`, `admin/` +
  `admin-app/` together and raises the site cache; then push gh-pages and main (Cloudflare). The APKs read `update.json`; the desktop icons open the
  web editions, so the setup .exe never needs reinstalling. Web editions update by themselves (`shim.js`, not inside the Android app): new files are
  fetched fresh (`sw.js` `cache: "reload"`, never the ~10-min web cache), the site is checked every 20 min, on return and back online, and a new version
  reloads when the app is idle (`window.__kwBusy`: no sale in the cart, no open dialog, not typing, 60 s untouched), else "✨ New version of KELSON
  ready · Update". Test: `scripts/offline-edition/autoupdate.js <gh-pages>` (:8799).
- **Real desktop (owner, 2026-12-23: "thats the sample of desktop view of mvp now make it real desktop"):** KELSON installed on a computer (web app,
  POS terminal, desktop icons; `__kwOwnDevice`, mouse, no touch screen) always opens the MVP's tablet-landscape side-menu layout filling the window
  (`realDesk` in `applyLayout`: layout `tablet` + `landscape` + `realdesk`, no tablet frame, no view switcher); phones and tablets are unchanged, and
  the claude.ai MVP keeps its preview switcher. The "Pilot demo" badge is gone everywhere, the claude.ai MVP too (owner, 2026-12-27: "remove pilot"; Demo editions say "Demo"); the app background has no
  grid lines. Test: `scripts/offline-edition/realdesk.js`.
- **KELSON desktop app for Windows (owner, 2026-12-23: "i want KELSON to be like desktop icon, desktop mode"):** `desktop-app/` (`installer.nsi`,
  `make-installer.py <out> [site]` → `KELSON-Setup.exe` + `KELSON-Demo-Setup.exe` (`-DDEMO=1`: KELSON Demo / KELSON Demo POS → `/demo/`, `/pos-demo/`, orange icons; owner 2026-12-23), NSIS, per-user, no admin) puts **KELSON** (`<site>/app/`) and **KELSON POS** (`<site>/pos/`,
  full screen) icons on the Desktop and Start menu; they open Edge (else Chrome) in app mode (`--app=`, own window, no address bar). Own teal icons
  (`kelson-app.ico`, `kelson-pos.ico`). Published at gh-pages `desktop/KELSON-Setup.exe`, linked from `/get/`. Unsigned (SmartScreen: More info → Run
  anyway). Built and checked inside (7z) but not yet run on a real Windows PC (wine crashes in the build container).
- **KELSON Super Admin app** (owner's request, 2026-12-15): a second Android app, `com.kelson.admin` ("KELSON Super Admin"), from the
  same shell (`android-app/src`) with `android-app/admin/` (manifest without the helper bubble, `strings.xml` = where it updates from).
  Its screens are the Super Admin terminal plus the phone bridges (`admin-terminal/build-app.py <gh-pages>` → `admin-app/`, own
  `update.json`). Build: `ADMIN=1 sh android-app/build.sh` → `KELSON-Admin.apk`; publish: `publish_apk.py <apk> <gh-pages> <code> <name> admin`
  → `admin-apk/`. Own version codes (1, 2, …). The store app's update addresses are in `android-app/res/values/strings.xml`.
- `scripts/mvptest/harness/`: daily headless test suites for the app.
- `admin-terminal/`: the Super Admin desktop terminal and its Gemma 4 desktop kit (start scripts);
  `make-installers.py <out>` builds the installers for gh-pages `/admin/`: the Windows setup wizard
  `KELSON-Super-Admin-Setup.exe` (NSIS, `installer.nsi`), a Windows .bat and a Mac/Linux .sh.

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

## Logbook photo reader: removed for good (owner's decision, 2026-12-13)

- The old logbook / handwriting photo reader (the `kwLogbook` and `kwPen` engines, TrOCR, the "Logbook photo" screens,
  `scripts/scanner/`, the `kelson-scanner` skill) was deleted from the app, the site and the tests. **Do not restore it
  and do not reuse any of its code** (not from git history either). If a logbook scanner is ever built again, start it
  from scratch with a new design.

## Scanner rules (Receipt Scan, Bills Scan, Text Scan)

- **No Claude for any KELSON store account (owner, 2026-12-24: "Remove Claude ai to all KELSON account"; "Very slow"):** this overrides the
  Claude parts below. `kw-read` never calls Claude for any kind (receipt, bill, text, notebook, shelf): only the Gemma 4 readers (Super Admin
  desktop, Google-hosted Gemma, the HF Space); none set → `not_set` and the phone reads offline. The claude.ai preview never reads with Claude
  (`scanAiOn` needs `window.kwReadServer`; Notebook Scan there says to use the KELSON app or Text Scan). **Offline first:** Receipt Scan reads
  on the phone first (seconds); when the phone's reading is unsure (no lines, no total, or lines ≠ printed total by more than ₱1) the KELSON apps
  read it again online with KELSON's Gemma 4 reader (owner: "it was working before"), else the phone's reading stays; Bills Scan only when the amount wasn't read. **Phone reads skip the Super Admin desktop** (owner, 2026-12-24: "dont use desktop use phone app"): `kw-read` v13 never waits
  for the terminal's job queue; Google's Gemma 4 models are tried fastest first (26B-A4B, 31B, E4B, E2B; a busy one hands over). **Crumpled
  receipts offline** (owner's photo, 2026-12-24): `paperCrop` finds the receipt in the photo (sure words, then grown by the paper's tint, so a
  bedsheet or table is cut away), and when the lines still don't add up the plain photo is read too, keeping the reading that adds up or the
  reader is surer of (`conf`); "of items" ends the product list. Owner's receipt: 6 junk lines → 4 lines, 3 prices right, ~10 s on the test computer.
  The Super Admin terminal is unchanged. Tests: `scanai.js` (now: nothing sent to Claude), `expscan.js`, `notebook.js`.
  **Receipts for Stock in, Expenses and Reports (owner's 5 receipts, 2026-12-24: "test it on offline"; "compatible to what KELSON app data need"):** the
  phone's receipt reader now drops VAT marks after prices ("65.00N", "55.00V"), senior/PWD discount and "Less VAT" lines, item counts and "Amount due" lines;
  takes the column quantity ("NAME 1 65.00 65.00", only when qty × price = amount); reads misread totals ("TOIAL", "fount. Due") and picks the total that
  matches the lines (`rcTotals`/`rcTotalIn(lines, sum)`), plus `due` = what was paid (Expenses); the date printed with a time, never the till's "Date issued";
  the store name only from real words (`rcNameOk`/`rcName`). Expenses → 📷 Scan reads a receipt first (amount paid, store, date) and the bill reader when the
  receipt's lines don't add up. Stock in's confirm already writes the purchase expense, so Reports get it. Before → after on the owner's 5 receipts (offline,
  photos kept outside the repo): lines right 1 → 3 receipts (bread 3/3, food 4/4 with the PWD prices, water 1/1); Expenses amount 2 → 4 of 5 (the 5th has a
  pen signature across its numbers); the crumpled purple supermarket receipt still reads 1 of 4 lines (an earlier photo of it reads 3 of 4). 6-20 s a photo.

- **Offline and on-device first.** Network use is limited to one-time downloads of pinned reader files (Tesseract in
  the offline edition; KELSON AI's Gemma files from huggingface.co at the pinned `REV` in `KelsonAI.java`, SHA-256
  checked). After that it must work in airplane mode.
- **Exception, for now (owner's decision): KELSON AI scan study.** In the claude.ai app only, receipts are read online
  by KELSON AI first (`readReceiptAI`), with the phone reader running beside it.
  Rules: a one-time notice before the first online read; a Settings switch (`kw-scanai`) that stops every online read;
  no photo kept; the study note (`store/scanstudy`, owner only) keeps both readings, the confirmed products, each
  reader's score and KELSON AI's reading ideas, so the offline reader can learn to match it. The stock-in check stays.
  The scanner site stays fully offline. The APK and the offline edition stay fully offline **unless the owner saves their
  own online reading key** in Settings ("KELSON AI online reading", `onlineKeyCard`; owner's decision): then `shim.js`
  offers `sample` through that key (key kept in the phone's IndexedDB `keys` store, never synced or in code; photos
  shrunk to ~1600 px; no photo kept). Off by default; removing the key turns it off. The card warns that a free key's
  uploads may be used by the service, so real stores need a paid key. Test: `scripts/offline-edition/onlinetest.js`.
  **KELSON reading server (owner's decision):** a phone signed in to its KELSON account, with no own key, sends receipt,
  bill and text photos to the `kw-read` function (`backend/supabase/functions/kw-read`), which reads them with KELSON AI
  and returns only the text. Photos only (no chat), ~1600 px, at most 2; nothing kept but a usage log (account, time,
  ok, ms, tokens: migration 0008, `kw_read_usage()` for the Super Admin); 40 reads per account and 1500 in total per day.
  The API key is the project secret `ANTHROPIC_API_KEY`, set by the owner in the Supabase dashboard; without it the
  phone stays offline. The same one-time notice and Settings switch apply. Test: `scripts/offline-edition/servertest.js`.
  **Super Admin "Claude AI" switch (owner's decision):** one switch (`kw_settings.claude_on`, migration 0009), in the
  Super Admin desktop terminal (`admin-terminal/`, served at gh-pages `/admin/`; no longer in the store's phone app). Off: `kw-read` and `kw-admin-ai` stop, phones read with their own on-phone KELSON
  AI, and the terminal answers with Gemma 4 on the Super Admin's computer (desktop kit: llama.cpp b12826 + the same
  pinned Gemma 4 E2B file, SHA-256 checked, listening on 127.0.0.1 only). The terminal and the switch are owner-only, so
  they may name Claude and Gemma 4; store-facing text still says KELSON AI. Tests: `admin-terminal/terminaltest.js`, `admin-terminal/signintest.js` (Google, email link, reset).
- **KELSON AI keeps learning (owner's decision, 2026-12-13):** no retraining and no web browsing on phones (the one exception is
  the Super Admin terminal's research, below). With each read, KELSON AI on the
  phone is handed (a) KELSON's learning pack, `data/learnpack/pack.json` (public facts only: billers, receipt shorthand,
  reading tips), published by `scripts/learnpack/publish.py <gh-pages>` to `/learn/pack.json` and fetched at most once a day
  with a plain GET that sends nothing about the store, checked as data only, kept on the phone (works offline); Settings
  switch `kw-learn`; and (b) the store's own fixes (receipt pairs, saved bills), which never leave the phone. Raise `v` on
  every pack change. Test: `learnpack.js`.
- **Learning shared through the Super Admin (owner's decision, 2026-12-13):** a store's summary carries `learned` (receipt
  shorthand → product name, power/water/internet biller names; never account numbers, amounts, customers or people), only
  with "Help KELSON learn" (`share.learn`; the server drops it otherwise, migration 0010). The Super Admin checks it in
  Admin → AI data → "KELSON AI learning" (Share / Don't share / Remove); shared items go to `network/learned`, which every
  store's KELSON AI reads (kept offline). "Download for the site" exports them for `data/learnpack` (phones without an
  account). Nothing reaches other stores without the Super Admin's approval. Test: `learnshare.js`.
- **Handwriting study (owner's request, 2026-12-13):** `scripts/handwriting/` is new code (not the removed logbook reader). It
  draws made-up store notes in 100 styles: 20 OFL handwriting fonts, downloaded at run time from github.com/google/fonts, × 5 mess
  levels (`make_samples.py`). It reads them with the app's own Tesseract steps (`read_tesseract.js`) and, for comparison only, with
  PP-OCR (`read_ppocr.py`, RapidOCR, Apache-2.0), scores them (`score.py`), and writes the results into the learning pack:
  `hand` (note words, mix-ups, study numbers) and `tips.text` (`build_pack.py`, raises `v`). Text Scan's basic reader runs
  `handFix`: look-alike letters in numbers, words one letter off a store word, store words run together. Names after
  Aling/Pak/Mbak… are left alone, and every change is listed with Undo. The phone's KELSON AI gets `learnHints("text")`. The
  Super Admin sees it in Admin → AI data → "KELSON AI learning" → Handwriting study. Samples stay outside the repo, and the
  public pack names no AI vendor. Test: `handwrite.js`.
- **Learning loop: phone test → Super Admin → Claude → next download (owner's decision, 2026-12-13):** a new learning pack is
  tested inside the app before it is used (`learnTest`): old pack vs new on the store's own checked work (Text Scan notes the
  person copied, `kw-handpairs`, kept on the phone only; receipt lines they matched; saved bills). If it reads them worse it is held
  back (`kw-learn-test`). With "Help KELSON learn", the store's summary `learned` adds `hand` (handwriting word fixes whose kept
  word is a known store word: letters only, never names or numbers) and `test` (counts only). The Super Admin checks them in
  Admin → AI data → "KELSON AI learning" and "Next version (Claude)" (`admin/nextbuild` request, `admin/buildlog` result). A daily
  Claude scheduled task merges approved items with `scripts/learnpack/next_version.py` (refuses account numbers, phones, links;
  stops when most stores held the current pack back), runs the tests, and publishes the pack and the site only if they pass.
  Installed apps update their web app from the site; a new APK shell needs a new APK. Test: `learnloop.js`.
- **✅ Correct / ❌ Wrong / ✏️ Edit after every scan (owner's request, 2026-12-14):** Receipt Scan (under the read note), Bills Scan
  (in the check dialog) and Text Scan (above the text) show `verdictBar`. Choices and fixes are kept on the phone only (`kw-scanfb`):
  which reader (phone KELSON AI / online KELSON AI / basic reader), the verdict, which bill fields were fixed (never the account
  number) and word fixes. KELSON AI is handed its own past mistakes with every read (`fbHints` in `learnHints`). With "Help KELSON
  learn", only the counts go up (`learned.scan`); the Super Admin sees them in "Next version (Claude)" → Scanner checks, and the
  daily Claude build reports them. Tests: `handwrite.js`, `learnloop.js`.
- **❌ Wrong → "What is this letter?" (owner's request, 2026-12-14):** Wrong opens `askLetters`: the phone's basic reader finds the
  letters it was least sure of (up to 5), shows each one cut from the photo with its word (made on the phone, never uploaded), and the
  owner answers or taps "Can't tell". KELSON reads again with the answers: a receipt is checked against its total (within ₱1), a
  bill or a text asks "Is it right now?". Answers are kept on the phone (`kw-glyphs`) and given to KELSON AI with every read; a letter
  is *confirmed* only when the total matches or the owner says yes, and only confirmed single letters are shared (`learned.glyph`,
  with "Help KELSON learn"). The Super Admin approves them ("Letter … is really …") into `network/learned.hand.confuse`, which every
  phone's KELSON AI reads; the daily Claude build merges them into the pack (`next_version.py`). Test: `askletters.js`.
- **Every letter, one at a time + handwriting memory (owner's request, 2026-12-14):** Wrong now walks through every letter
  (`askLetters`: "Letter i of N", KELSON's guess prefilled, Back / "This word is right" / "All the rest is right") until the owner
  confirms the text (a receipt still checks its total). Confirmed letter shapes (16×16 ink maps, not photos) are kept on the phone
  (`kw-penmem`, `penAdd`/`penGuess`) and backed up only to the owner's own store data (`store/penmanship`); Text Scan's basic
  reader uses them for letters it is unsure of (`penApply`; it keeps the reader's upper/lower case). Only letters with real ink are asked
  (`inkMark`: paper grain and specks are skipped), each shown boxed in its line (`letterInLine`) with "Not a letter"; when too few
  clear letters are found, it asks for a closer, brighter photo instead. Shapes go to the Super
  Admin only with "Help KELSON learn" (owner's decision 2026-12-24, the store owner's data privacy consent; single letters as ink dots, never photos,
  for the TensorFlow handwriting reader, see Notebook Scan) and never to other stores; without it the summary carries counts only (`learned.pen`).
  Confirmed single-letter mix-ups go the usual `learned.glyph` way. Test: `askletters.js`.
- **📒 Notebook Scan reads with Claude (owner's decision, 2026-12-24: "add notebook scanner it will use claude ai to scan the photo of notebook to
  read messy hand written … make it fast 15 seconds"; "kelson ai teach … to read messy hand writing"):** Scanner → 📒 Notebook Scan (`viewNotebook`,
  `readNotebook`, `home/notebook`). The phone app sends the photo (shrunk to 1600 px JPEG) only to KELSON's reading server (`kwReadServer.notebook` →
  `kw-read` with `kind:"notebook"`: no Gemma first, Claude Opus 5.6 on low effort, 25 s limit, no retry; never the owner's own key); the claude.ai app
  reads with its own KELSON AI (`sample`). Same one-time notice, `kw-scanai` switch, Super Admin Claude AI switch, daily limits and usage log; no photo kept;
  the store screen names no vendor. The text shows with its seconds, ✅/❌/✏️, edit and Copy; nothing is saved. **Teaching:** ✅ Correct, Copy or "✅ Right,
  teach the phone" (`nbTeach`) runs the basic reader on the same photo, lines its words up with the confirmed words (`nbAlign`: in order, same length,
  ≤ half the letters different; one-letter words skipped) and adds those letter shapes to `kw-penmem` (≤300 a page), which Text Scan's basic reader uses
  offline. Not timed on a real phone or the real server yet (the 15 s is the target). Test: `notebook.js`.
  **Can the phone read messy handwriting offline yet? (owner, 2026-12-24: "super admin to know if the tensor flow already knows"; "all messy handwriting
  will be direct to super admin data then update the tensorflow … offline"; "as long as they agree on data privacy"):** before teaching, `nbTeach` reads the
  page with the phone's own offline reader and scores it against the confirmed text (`hwAcc`, letters right %, `kw-hwscore` ≤60). With "Help KELSON learn"
  (the owner's consent) the summary carries `learned.hw` (pages, first-5 / last-5 averages) and `learned.penS` (≤400 confirmed single letters as 16×16 ink dots:
  never photos, words, names or numbers in context); without it nothing leaves the phone. Super Admin → AI data → "📒 Messy handwriting reader (TensorFlow,
  offline)" (`hwReaderCard`): a verdict (Not yet / Getting there / Yes = reader ≥90% on unseen letters, 2000+ letters, 3+ stores, phones ≥90% on pages), each
  store's page scores, and 🧠 Train (`hwTrain`: TensorFlow.js in that browser, 256 → 48 → letters, shifted copies, 15% kept aside to test) → `network/hwmodel`;
  phones keep it offline and run it in plain JavaScript (`hwGuess`, ≥0.8 sure) after their own handwriting memory in `penApply`. Claude never trains it.
  **Notebook → store formats (owner: "convert to stock format, pos format, bill format, report format"):** "Use this text as…" (`nbFormats`/`nbParse`, on the
  phone, nothing sent; Claude never sees the store's data): 📦 Stock in (stock-in lines to check), 🧾 POS sale (matched products in the cart), 💡 Bill
  (`billDialog` prefilled), 📊 Report (text + Copy + CSV). A product written in full keeps its own numbers ("555", "155g"). Text Scan's offline text has the same buttons (`nbFormats(text, "ts")`). Sentences work too (owner: "even if sentence text"): number words → digits, the verb sorts each line into sale / stock in / bill / credit (`NB_KIND`; credit lines are listed, adding them to Credit automatically is Next), "at 30 each", "tig-25", "bayad 1,250" read as price or amount, small words dropped from the name (`NB_SMALL`); each button takes only its kind's lines when the text has any. A refused read (`off` / `not_set`:
  the Claude AI switch off or no key) says so in plain words. Tests: `notebook.js`, `hwreader.js`.
- **Text Scan reads all the text, offline, ~10 s (owner, 2026-12-24: "read text first, all of it, make it text, 10 seconds, offline"; his
  screenshot showed an empty box):** the basic reader (`pageLetters` kind `text`) finds the paper first (`paperCrop`), reads at ≤1800 px,
  keeps every line with a sure word (3+ letters/digits at 60%+) or 55%+ average and trims speck words at the line ends; the plain photo is read
  too only when the first look found little and < 6 s passed. Owner's 5 receipts (offline, test computer): 9-37 clean lines each in 3.5-9.1 s
  (before: 38-82 lines, mostly specks from the table, 4.4-12.9 s). Not timed on a real phone. In every edition (site v204: app/, demo/, pos/, pos-demo/; the APKs and the Demo APK take it from `update.json`, no new APK). Tests: `handwrite.js`, `askletters.js`, `notebook.js`.
- **3 readers, each where it fits (owner, 2026-12-24: "Use 3 kind of scanner with definition where to use"; "Don't touch bar code scanner"):** the
  scanner page names them (`#scReaders`, store wording without vendor names). **Printed text and neat writing → KELSON text reader** = PP-OCRv3 (PaddleOCR
  models, Apache-2.0; ONNX copies from RapidOCR 1.2.3, Apache-2.0) on ONNX Runtime Web 1.17.3 (MIT), on the phone (`ppoLoad`/`ppoRead`: finds each line,
  straightens a tilted one, reads it). Files: `scripts/ppocr/fetch.py <out>` (pinned PyPI/npm downloads + LICENSE/NOTICE, SHA-256 checked) → gh-pages `ai/ppocr/`
  (github.io first, Cloudflare second; ~24 MB once: only the engine file the phone uses), SHA-256 checked again in the app (`PPO.sha`), cached in `kw-engine`.
  Receipt Scan reads with it first and keeps it when the lines add up to the total (within ₱1), else the basic reader reads too and the reading that adds up
  wins; Text Scan keeps it when it is sure (average ≥ 0.75; printed text kept as read, no handwriting word fixes), else the basic reader with the handwriting
  memory; Bills Scan keeps it when it found amount, due date and account, else the basic reader fills what is missing. `kw-ppocr` = "off" turns it off;
  any failure → the basic reader. **Messy notebooks → KELSON AI (Gemma 4) on the phone** (strong phones, offline) first in Notebook Scan, then KELSON's online
  reader. **Product photos and unsure letters → KELSON photo reader** (TensorFlow.js: Shelf Scan quick check, photo find, `hwGuess`). The barcode scanner is unchanged.
  Before → after on the owner's 5 receipts (offline, test computer, photos outside the repo): product lines right 8 → 12 of 13 (receipts right 3 → 4 of 5;
  the crumpled supermarket receipt 0 → 4 of 4), 5 s when the text reader's reading adds up, 14–16 s when both read, 30 s when neither adds up (before:
  8–20 s). Text Scan on the receipts: clean lines (22–36) where the basic reader gave mostly garbled bits, 5.5–7.4 s. Not timed on a real phone.
  Tests: `ppocr.js` (PPOCR=<fetch.py output> for the reading checks), `handwrite.js` (keeps the text reader off: it tests the handwriting path).
  In every edition (site v205: app/, demo/, pos/, pos-demo/ + `ai/ppocr/`; the APKs take it from `update.json`, no new APK). The HR icon is in every edition from site v206.
- **Text Scan: notes are read by Gemma 4 only, never by Claude (owner's decisions, 2026-12-14; Notebook Scan above is the 2026-12-24 exception):** Text Scan never uses Claude
  (no own key or claude.ai reading for text). Order: KELSON AI on the phone (Gemma 4); else, for a signed-in phone, after the
  one-time notice and with `kw-scanai` on, KELSON's own Gemma 4 reading server (`kwReadServer.read`, `kind:"text"`); else the
  phone's basic reader (with the handwriting fixes and memory). Receipts and bills keep their online options.
- **KELSON's Gemma 4 reading server (owner's decision, 2026-12-14):** a **private** Hugging Face Space (free CPU) built from the
  one file `backend/gemma-space/Dockerfile` (llama.cpp at a pinned commit + the same pinned Gemma 4 E2B files, SHA-256 checked;
  no photos or text kept). `kw-read` calls it first when the Supabase secrets `GEMMA_URL` (`https://<name>.hf.space` only) and
  `HF_TOKEN` (a read token, set by the owner in the dashboard, never in code or chat) are set; Claude is only a backup for
  receipts and bills. The probe answers `{gemma, claude}`; a sleeping Space answers "waking". Test: `backend/gemma-space/kwreadtest.ts`.
- **Chat "Babalikan kita" (owner's decision, 2026-12-14):** when the chat helper isn't sure, a signed-in phone (after a one-time yes;
  Settings switch `kw-zask`) sends only the question (names, numbers, links taken out; no store data) into the owner's `reports/<uid>` doc
  as `kind:"ask"` and says it will get back to them. The Super Admin terminal answers open questions with Gemma 4 on the Super Admin's
  computer only (thinking off, short answers, checked every 15 s; **never Claude**, even with the Claude AI switch on; owner's decision 2026-12-15). **Internet research (owner's decision 2026-12-15):** for business, finance, sales and marketing questions only (`TOPIC_RE`, else Gemma's
  yes/no), the terminal makes one short search query from the question (names, numbers, links taken out; nothing about the store) and
  reads Wikipedia (free, no key; en + tl/id) as research notes; Gemma 4 answers in its own warm, natural words (`by: "Gemma 4 + research"`,
  sources kept in the item for the Super Admin, not shown in the store's chat). Gemma isn't retrained; "more human" comes from the
  prompt and the notes. Phones never browse. Other questions are answered without the internet and the phone shows the answer in the helper's own voice (no AI name in the chat), keeping it
  (`kw-zlearned`) to answer the same question offline. Permit questions get the built-in steps plus extras by business type
  (`bizPermitExtra`: barber/salon, eatery, store). The desktop start scripts pick the strongest Gemma 4 the computer's memory allows
  (26B-A4B / E4B / E2B, pinned and SHA-256 checked). Tests: `zask.js`, `admin-terminal/asktest.js`.
- **Chat talks like a person (owner's request, 2026-12-15):** the chat never names KELSON AI ("Still thinking…", "💡 More detailed
  answer", "I don't know that one yet. Want me to find out…?"). Reactions are answered, not treated as questions (`zReact`): curses
  **Bad expressions and insults** ("Potek", "putang ina", "shit", "anjir", "bobo mo"; `BAD_RE`/`zIsBad`) get **no reply** (only the
  quick topics), are never sent, are taken out of any question sent, and the terminal closes any that arrive (`status:"closed"`). Mild sighs
  ("hay naku", "aduh" → "What happened?"), laughs, "ok/sige/siap", "never mind" and a lone "?" get a short reply in the same language
  and are never sent anywhere. "Where is the answer?" (`zWaitStatus`) names the question still being
  found out (`kw-zask-wait`), how long ago, and checks again; an answer that reaches a closed chat stays unread (`zUnsee`).
  Tests: `zreact.js`, `zask.js`.
- **The helper's own voices (owner's request, 2026-12-15):** Gemma 4 hears but can't talk, so the helper speaks with the phone's own
  free voice engine: each answer in its own language (English in an English voice, Tagalog in the Filipino voice, Bahasa in the
  Indonesian voice; offline once downloaded). A Tagalog/Indonesian chat on a phone without that voice speaks English and shows the
  voices card (`voicePanel`: ✅ ready / ⬇️ Get it (free), ▶ Test; ✕ hides it for a week, `kw-zvget-hide`; also + menu → Voices). Get opens Android's voice download (`KelsonTTS.installVoice`, APK 38+); coming back re-reads the voices and the helper says it
  has its voice now. Browsers get the steps instead. Test: `nativevoice.js`.
- **One helper voice everywhere (owner's request, 2026-12-15):** the chat, reminders, low-stock/expiry and supplier-order
  alerts, order call-outs and spoken tips all use `helperVoice()`: the owner's pick (`kw-zvoice-pick`, chosen in the Voices panel,
  `voicePicker`) or Auto: English = a British "JARVIS" style voice (Auto/Male: British male; Female:
  British female); Tagalog and Bahasa = the phone's own Filipino / Indonesian voice so they sound fluent, male or female as chosen
  in sign-up, Settings or the chat menu (Auto: male). No recorded clip in another voice is mixed in; a device with no voice of its
  own says every line in the one KELSON voice instead. Paid online studio voices are not used for live answers (cost, internet,
  free-tools rule). **Master switch `KW_VOICE_ON`** (owner's decision 2026-12-15): false silences every voice and hides the voice
  buttons (answers stay on screen; test `novoice.js`). Same pitch and rate every time; text follows the voice's language. It waits for the phone's voices
  before speaking and retries once with a backup voice; the Android shell queues lines until its voice engine is ready (APK 39+).
  Tests: `onevoice.js`, `callout.js`.
- **A realistic voice (owner's requests, 2026-12-15: "not sound like a robot"):** English uses **Kokoro** (kokoro-js 1.2.1 from
  cdn.jsdelivr.net + onnx-community/Kokoro-82M-v1.0-ONNX q8 at the pinned revision `REAL.rev` from huggingface.co, both Apache-2.0;
  ~95 MB once, on Wi-Fi by itself or "✨ Realistic voice → Get" in the voices card; kept in the browser's cache, then offline). British
  male George (Auto/Male, JARVIS style) or British female Emma. It runs in a background worker (the app never freezes) and makes the
  sound on the phone (nothing is sent). A phone slower than 1.5× real time keeps its own voice (no mixed voices in one answer).
  Tagalog/Bahasa: the phone's own natural voice; while online the phone's "network"/natural voices are preferred (Android's are its
  realistic ones), on-phone ones offline. No pitch bending (it sounds robotic); emoji and symbols are never read out (`sayable`); "1-pc" / "2pcs" are said "1 piece" / "2 pieces" (piraso, buah), never "percent", and a
  call-out says "1 order of 1 piece Fried Chicken" (`sayUnits`, owner 2026-12-20).
  Setting `kw-zvreal` ("off"). (Its test `realvoice.js` was removed with the old Live talk; no suite covers it now.)
- **No Dine-in in a sari-sari store (owner, 2026-12-15):** 🍽️ Food menu only changes a **branch** into a food business; from the main
  sari-sari store it asks which branch. A main store that got the restaurant look that way shows "🏪 Back to sari-sari" in POS (sample
  dishes taken off, its goods untouched). Product drawings (`foodEmoji`) show for any product with no photo, in every store. Test: `sarisari.js`.
- **Language by country, in Settings (owner, 2026-12-20):** no language switch at the top (`#langToggle` hidden). The first screen
  (`viewAccountFirst`) asks the country (`#afCountry`), then only its languages (`LANGS_OF`: Philippines = English + Tagalog,
  Indonesia = English + Bahasa Indonesia); Store settings → Country and language shows the same. English is the default for now (owner, 2026-12-22: "Just make it English for now"); picking a country keeps English
  unless the person chooses one of its languages. A new phone first shows only "Choose your country" (`#countryFirst`, `kw-country-ok`); the next screen shows the chosen
  country with "Change country" (no second country choice). Tests: `langcountry.js`, `scripts/offline-edition/phonesignup.js`.
- **✏️ Edit store, Dine-in option, 1-year report (owner, 2026-12-16):** Branches → ✏️ Edit store on every row (main too; it opens that
  store first, PIN asked) sets its name and kind (`storeEditDialog`, `STORE_KINDS`): coffee shop / fast food get their ready menu, Dine-in/Takeout
  POS and the kiosk on; barber/salon their services and staff incentive; goods of the old kind are archived (`offFor`), never deleted, and come
  back when the store returns to sari-sari. A sari-sari or grocery store has **no Dine-in/Takeout** unless the owner turns on Settings → Business type →
  "🍽️ Also sells cooked food" (`store.dineOpt`, off by default; `storeCfg().dine`). Loading the demo makes the main store a sari-sari store.
  Reports → **1 year** (owner PIN) shows monthly rows (`monthRows`). Test: `storeedit.js`.
- **POS is always full screen (owner, 2026-12-20):** every layout. Desktop and tablet show one slim fixed KELSON bar (`posbar`: Home, POS,
  Stock, Scan, Credit, Reports; no Branch) that slides up/down (▴ / ▾ Menu or a swipe, `kw-posbar`); the products slide under it while the
  sale panel stays put. Phones hide the bars and show 🏠 Home. A tablet held sideways copies the desktop POS (cart on the right, no side
  panel; the swipe-in panel is for sideways phones only). Food and drink stores have no Bills button (it returns only while a bill is open).
  POS uses the whole width. Food stores get a **👨‍🍳 Kitchen box** on the right under the sale (`kitchenBox`: live orders, Start / Done /
  Served) with ⛶ in its top-right corner to maximize the kitchen screen; the maximized kitchen has **🔒 Lock screen** in its top-right
  corner (`kw-kitlock`): that device stays on the kitchen (other screens, Back, Esc and reloads return to it) until staff hold 🔒 1.5 s
  (owner PIN if set). **POS or Kitchen (owner, 2026-12-20):** opening a food or drink store ("Which store?", or after log-in when the
  main store is food) asks how this device is used (`openAsPicker`): 🧾 POS opens the POS; 👨‍🍳 Kitchen opens only the kitchen screen,
  locked. Both devices are signed in to the same store, so orders and Start / Done / Served sync through `kitchen/<id>`, like a fast-food
  counter and its kitchen. **Ready orders are called again every 15 s** on the kitchen screen (one at a time, up to 10 min after
  Done; `kw-recall`, the 🔁 15s ON/OFF switch in the Ready column's right corner, this device only); the POS kitchen box fills the space
  under the sale and has 🔊 on ready orders. **Kitchen name and logo:** tap the Kitchen title (`kitBrandDialog`, owner PIN if set): a
  name and an emoji or the owner's own picture (shrunk to 128 px), saved in the store profile (`kitName`, `kitLogo`) for every device.
  Test: `posrail.js`, `drawer.js`, `kitbox.js`, `storepick.js`.
- **Store hours, opening the POS, POS lock, kitchen on a TV (owner, 2026-12-20):** food and drink POS shows a bar (`opsBar`): open /
  closed, hours, cashier, shift (tap: cashier, shift, Open / Close store). Hours, shifts and who may open the POS live in the store
  profile (`store.ops = {open, close, shifts, people}`); the day's state stays on the register (`kw-ops:<user>:<store>`). Early/late blocks
  only once hours are saved. The first sale opens the store when nobody pressed Open; before opening, after closing or after Close store a
  sale needs approval (`managerApprove`, 60 min). **Opening the POS** (`posGate`, once per business day per register, again after Close
  store) and **unlocking the POS lock** need a manager, supervisor or owner (`approveBox`): the owner PIN, a person's password, or their
  QR card (front or back code, `qrCardBox`, printable as two pages; qrcode-generator 1.4.4 MIT, `demo/LICENSES`). Only salted hashes are
  saved; the card codes are shown once. An opened POS is locked to the POS (`kw-poslock`, 🔒 `posLockBtn`: no Home, no menu bar; hold
  1.5 s to unlock). Cashier and shift go on the sale and the receipt. Kitchen → 📺 TV (`kitTvDialog`): TV mode (big text, full screen,
  `kw-kittv`) plus the ways to reach a TV: screen cast over Wi-Fi, the TV's own browser signed in to the store, or HDMI. Bluetooth carries
  sound only (a speaker for call-outs). Tests: `storehours.js`, `poslock.js`.
- **Log out in the claude.ai MVP (owner, 2026-12-20):** the MVP signs in with the claude.ai account (no phone account hub), so KELSON menu →
  🚪 Log out shows the signed-out screens (`viewSignedOut`: Choose your country → Create account / Sign in; `kw-outprev`); looking does not
  change the store's country. It is a complete log out (owner, 2026-12-20): no store name or KELSON menu, no "Later" skip, and the
  session ends (`endSession`: unlocked PINs, POS/kitchen lock, the opened POS). Sign in (Create account leads there too) needs the owner
  PIN or a manager's/supervisor's password when one is set (`outSignIn`, rate-limited); with none it opens with the claude.ai account.
  Nothing is deleted. Test: `mvplogout.js`.
- **Kitchen screen in full screen (owner, 2026-12-15):** 👨‍🍳 Kitchen opens full screen (top bar and bottom menu hidden; `kw-kitfull`,
  "⤡ Menu" / "⛶ Full screen"); the device's own Back button leaves full screen and stays on the Kitchen. Only made-to-order items
  (`product.menu` or custom items) go to the kitchen: canned goods and bottled drinks are handed over at the counter. Test: `kitfull.js`.
- **Branches of different kinds, never mixed (owner, 2026-12-15):** only the **main store** creates branches (owner, 2026-12-16: inside a branch there is no + Branch, `#brMainOnly`; "Keep products apart" switches to the main store first). + Branch opens the form with the quick kinds at the top (`#brQuick`, "What kind of branch?"): 🏪 new sari-sari store (zero stock,
  nothing copied), ☕ coffee shop, 🍔 burger, fries & drinks, 💈 barber shop, 💇 salon. The main store keeps its old data. Each branch
  has its own products; its type is kept in the branch list (`biz`) and shown on its row, and its buttons sit under its name (no
  sideways scrolling on a phone). A ready menu is never added to a branch that already sells something else: it offers a new branch
  instead. Barber shop (`svc-barber`) and salon (`svc-salon`) are services (`product.svc`, no stock, no kitchen, no Dine-in) with
  **staff incentives** (`store.incent = {on, pct, staff: {id: pct}}`; default 20% barber, 15% salon): checkout asks "Who did it?",
  the sale keeps `workerId`, `incentPct` and `incentive` (worked out then, after discounts), and POS → 💈 shows each person's
  services, sales and incentive (today / week / month). Tests: `branchfood.js`, `svcbranch.js`.
- **Smooth conversation (owner's videos, 2026-12-21):** "hi" is a greeting (a laugh needs "haha", "hihi"…); a bare "report" asks
  "Sales report or a problem with the app?" and only "report a problem", "bug"… start a report; while a report is open, a real store
  question (`leavesReport`: an intent, a question word, a 100-questions match, nothing about an app problem) leaves it and gets its answer.
  "Please answer" / "I need an answer" / "sagutin mo" (`zNeedAnswer`) answers the last real question again with a sorry (`ctx.lastUserQ`);
  a sentence cut off at the end ("I don't have a") asks for the rest; "how do we grow sales?", "business tips" get real tips (the 100
  questions' n=73); money worries, "ang saya naman" and "okay, thank you" get a person's reply. Test: `smoothtalk.js`.
- **Live talk and Super Admin Talk removed (owner, 2026-12-21):** the old 🎙 Live talk and the terminal's 🎙 Talk were deleted, code and
  tests (`livetalk`, `liveconvo`, `liveread`, `realvoice`, `talktest`, `ostest`). Do not bring them back from git history.
- **📞 Live talk deleted for good (owner, 2026-12-22: "its no use permanent delete live talk"):** the rebuilt Live talk (`liveTalk`, `#zCall`,
  ＋ menu entry, `partnertalk.js`) is gone. Do not bring back either version from git history. The chat's 🎤 mic stays.
- **🎤 Voice assistant (owner, 2026-12-22: "hold 5 second then the mic will on … it will finish talk first before another instruction so no
  lag"; "voice will activate without chat and we can see app background"):** hold the floating helper button (or the chat's 🎤) 2 s (a red
  ring fills). Held on the helper button it runs **without the chat on screen**: the chat dialog stays hidden (`#dlg.va-bg`) and a small bar
  (`#vaPill`) over the app shows what was heard and the answer, with ✕. Turn by turn (`vaListen` → `ask` → `vaWait`): the mic stays closed
  while the answer is being worked out or spoken and opens again only after the voice has finished (~1.6 s quiet); silence or ✕ ends it.
  Answers are spoken for the session even if auto-speak is off. Where the page has no speech-to-text (Android app view), KELSON AI on the
  phone hears it (`aiHear`: light voice detector, ends after ~0.9 s quiet, max 12 s, 16 kHz WAV via `kwWav`, recording dropped after the read).
  A short tap still opens the chat (and ends a running voice assistant). **🔒 Voice lock** (owner: "the first voice it hears it will focus on
  that voice; to restart hold 5 seconds again"): while the mic listens the phone measures the voice (`voicePrintStart`: pitch + tone over 8
  bands, nothing recorded or kept); the first turn's voice is kept for the session and a turn with pitch more than ~19% off (`VP_F0` 0.25
  octave) or tone more than `VP_SHAPE` 4.5 dB off on average is ignored ("Another voice: ignored"; 4 in a row ends it). Holding 5 s again
  (helper button or 🎤) takes the next voice; the session ends = forgotten. While it runs the hidden chat isn't modal, so the app stays usable.
  Measured on made-up voices through the real analyser (`--use-file-for-fake-audio-capture`): same voice 2/2 kept, clearly different (man /
  woman / child / deeper man) 4/4 ignored, a similar man (pitch 7% off) is let through. Simple, not a security check. Not checked on a real
  phone or real voices. **Phone app hearing (owner, 2026-12-22: "hold 5 second not working", "I cannot hear me"):** the Android app view has no
  speech-to-text, and KELSON AI hearing a recording was slow and needed the big download, so the bar sat on "Listening…". Now `KelsonSTT`
  (APK 48+, Demo 5+, Admin 5+; Android's own SpeechRecognizer, offline preferred, live words via `window.__kwSTT`) hears first in the app
  (`hearWay`: dictation → browser → native → KELSON AI); the voice lock is off with it (Android gives the mic to one listener), and with no way to
  hear the bar closes with a message. **2-second hold** (owner, 2026-12-22: "make it 2 second"; `VA_HOLD`). **Silent recognizer** (owner: "cannot
  hear me"): APK 50+ (Demo 7+, Admin 7+) tries the language offline → online → English (US) → the phone's default and remakes a busy recognizer;
  the bar says "Starting the mic…" until Android is ready, then "Listening… speak now", "Hearing you…". With no "ready" in 4 s, nothing in 10 s,
  or every way failed, Android's own voice popup opens (`KelsonSTT.dialog`) and is used for the rest of the visit (`voice.natDlg`).
  Not checked on a real phone. Test: `voiceassist.js` (fake mic, voice and recognizer, incl. a silent one).
- **Lag fix (owner, 2026-12-22: "all chat lagging and the app also"):** `isPhone`/`applyLayout` read the screen size on every draw, which made
  the browser lay out the whole page again each time. They now use the size kept from `resize` (`VW`/`VH`) and cached media queries.
  Measured on the test page at 4× slower CPU (a cheap phone): long work while the app opens 10.4 s → 4.2 s; the chat with 300 saved messages
  opens in ~0.2 s and a key press takes ~21 ms. Not measured on a real phone.
- **Typing doesn't stop the helper's voice (owner, 2026-12-23: "continue talking dont mind if user is typing"; "the chat will still talk finish its
  sentence or report"):** typing never stops it. Send (`softBarge`) lets the sentence being said end, drops the rest, then says the new answer
  (`TTS_CUR`/`TTS_SOFT` in `ttsGo`; the realistic voice waits for its sentence too, `REAL.soft`); tapping 🎤 while it talks shows "Finishing my
  sentence…" and opens the mic after that sentence (≤4 s). **Holding 🎤 2 s = holding the helper button** (owner: "make it same function except no chat"):
  the voice assistant runs with the chat hidden and the voice bar shown. Tests: `ztalk.js`, `softvoice.js` (fake 1.5 s sentences), `subjmenu.js`.
- **Icon subjects in the chat and voice (owner, 2026-12-23: "subject trigger (stock) … ask the person what he want to know … do it to the all icons"):**
  a bare icon name (stock, reports, POS, credit, scanner, branch, stock in, expenses, bills, expiry, cash, kitchen, home, settings; EN/TL/ID) gets
  "What would you like to know about X?" with numbered options as chips (`SUBJ`, `zSubjMenu`); the next message picks by number, label or keyword
  (`zSubjPick`): the store's own data (fast / slow moving, low stock, stock value, sales periods; 7+ days need the owner PIN), the intent's answer, or
  how it works (`SUBJ_HOW`, own EN/TL/ID text, else the app FAQ). A bare "report" still asks sales report or app problem; "reports" opens the menu.
  Test: `subjmenu.js`.
- **Icon menus by voice, in the terminal and in the PDF (owner, 2026-12-23: "do all 3"):** asked **by voice** (🎤 tap, 🎤 or helper hold 2 s),
  the menu is read aloud ("Number 1, How does it work. … Say the number or the name.", `ctx.sayAs`), even with auto-speak off, and the mic opens again
  once the voice has finished (`subjListen`; the voice assistant listens anyway); "one", "two", "won", "pangalawa", "number 2 po", "fast moving"
  pick (`SUBJ_NUM`). A typed menu stays silent. The menus are exported from the app (`window.__kwSubjList`, after the chat opens) by
  `scripts/kb-pdf/export_menus.js` → `data/kelson-faq/icon-menus.json` (14 icons, 54 choices, EN/TL/ID, how-it-works texts) and the terminal's
  embedded `#kwIconMenus`; run it after any `SUBJ` change. **Super Admin terminal:** a store chat question that is only an icon's name is answered
  at once with the numbered menu in the store's language (`by: "KELSON menu"`, `subj`, no Gemma 4); the phone shows the choices as chips and the
  next "2" picks. A question naming an icon gives Gemma 4 "KELSON APP FACTS" for it (`imMentions`, `imFacts`). Typed terminal chat: "stock" →
  menu, then a number shows how it works or asks Gemma 4 from the store summaries; `/menus` lists them. **PDF:** the Business Knowledge Pack
  opens with "KELSON icon menus: ask by chat or voice" (summary table + one card per icon in 3 languages, `make_pdf.js`).
  Tests: `voicemenu.js`, `zask.js`, `admin-terminal/menutest.js`.
- **The PDFs are Gemma 4's chat knowledge + self-learning (owner, 2026-12-23: "Download the all pdf to gemma4 chat knowledge", "update also super
  admin chat", "how can we have self learning"):** Gemma 4 isn't retrained; with every question it is handed the matching pages of the PDFs.
  `node scripts/kb-pdf/gemma_knowledge.js` embeds the English Reading & Reply Guide (`scripts/kb-pdf/english_guide.json` → `#kwEnGuide`) in the
  store app and the terminal, and the Business Knowledge Pack (`biz-kb.json` → `#kwBizKb`) in the terminal (run it after changing either, then
  publish_all). **Phone KELSON AI** (`aiAnswer`) adds "KELSON ICON MENUS" (`subjFacts`: an icon named in the question → its choices and how-it-works)
  and "HOW TO READ AND REPLY" (`replyRules`, guide sections 1, 5, 6, 7, 9, 10, 12) to the business notes and app FAQ it already had (`__kwGemmaNotes`).
  **Super Admin terminal** (`knNotes`, `window.__kwKnow`): store questions, answer drafts, support drafts and the typed Super Admin chat get the
  closest Business Knowledge answers in the asker's language (`knBiz`, ≥0.4), the icon menus, the whole reply guide and, **self-learning**,
  "ANSWERS THE KELSON TEAM ALREADY CHECKED" (`knChecked`, ≥0.5): the shared answer memory (`network/answers`) and this computer's history replies
  sent by the Super Admin (never Gemma's own unchecked ones). Each answer the team saves or sends improves the next answers, and saved ones also
  reach every phone offline. Tests: `bizkb.js`, `admin-terminal/menutest.js`.
- **Chat full screen, saved, paragraph box, what KELSON can do (owner, 2026-12-22):** the chat fills the screen (`#dlg:has(#zChat)`), the box is a
  growing textarea (phone keyboard Enter = new line, send with the button; computer Enter sends, Shift+Enter new line), the last 300 messages are
  kept on the phone as text only (`kw-zchat:me`, cleared by a full log out), "what can you do?" lists `KELSON_CAN`, and KELSON AI on the phone gets
  that list with how-to questions (`APPQ_RE`). Fixed: the chat's KELSON AI answers had been failing on a leftover `live` flag. KELSON menu always shows
  🏪 Choose store (no branches → Branches page). Test: `chatfull.js`.
- **KELSON app knowledge + Taglish word list (owner, 2026-12-23: "make gemma 4 understand this even if we shuffle word by word also can translate
  tagalog use trigger subject", "per icon per system", "install philippines english taglish dictionary", "English reading comprehension"):**
  `data/kelson-faq/build_faq.py` → `app-faq.json`: 101 app questions from the features guide (every icon and system), each with a subject,
  trigger words (English + Tagalog), the question in both languages, other wordings and answers in both (the "works offline" one has 10, said
  in turn, `kw-faqalt:<id>`). Embedded as `#kwAppFaq`; `faqMatch` uses word-root sets (order-free, rare words count more): right first 101/101 in
  English, Tagalog, both shuffled, 20/20 other wordings. `talk()` answers an app question from it (`FAQ_SURE` 0.6, or `FAQ_MAYBE` 0.42 when the
  built-in brain was unsure), never over the store's own numbers. `build_taglish.py` → `taglish.json` (`#kwTaglish`, 261 common Philippine
  English / Tagalog / Taglish words + texting spellings: meaning, type, job). KELSON AI (Gemma 4) gets "KELSON APP FACTS" (top 3) and "READING
  NOTES" (`readNotes`: the question word by word, what kind of question, what it is about) with every question. No second AI model (Qwen) on
  phones: memory and download. Test: `appfaq.js`.
- **Sales plan, periods and price movement in the chat (owner's screenshots, 2026-12-23: "I need sales" got bare numbers; "prediction … sales recommendations
  and business tips using historical data … better plan and strategy"; "We need to promote our pos more"; "Days weeks months yrs data to answer"; "product price
  movement history … over price or cheap to buy"):** "I need sales", "sales plan", "strategy", "forecast" and "how do we grow sales?" get `salesPlan()`: where
  the store stands (today, 7 days vs the week before, 30 days), the next 7 days from `storeForecast` (money, strongest day, payday), a numbered plan (order what
  runs out with amounts, top sellers up front, slow movers with no sales in 14 days to bundle, busiest hour), "🧾 Put KELSON POS to work" (record every sale,
  bundles, Suki price, supplier order from the forecast) and 2 business tips; after "sad" a kind lead. Periods (`periodRange`, EN/TL/ID): a day ("yesterday",
  "2 days ago", "kamakalawa"), a week / month / year ("last week", "3 months ago", "this year") or a rolling window ("last 6 months") for best sellers or sales
  (`periodList`: total, a-day average, vs the period before); one day is open, weeks/months/years need the owner PIN like Reports (`repOpen`). Price movement
  (`priceStats`/`priceMoveText`, "price history of X", "mahal ba", "cheap to buy?"): each stock-in's cost per piece with ▲/▼ and supplier, lowest/highest/average,
  selling price and margin, stock and days it lasts → CHEAP now (stock up) / HIGH now (buy only a week's worth, check suppliers) / margin shrinking (price to keep
  the old margin) / cheapest supplier; no product named → `priceMovers()`. All from the store's own records on the phone, nothing sent. "how do I…" no longer
  counts as "my store's numbers" (advice reaches KELSON AI). Chat chips keep their height under a long conversation. One voice at a time: the realistic voice
  stops every queued sentence (`REAL.srcs`), and the phone voice and the realistic voice stop each other. Not checked on a real phone. Test: `salesplan.js`, `chatfull.js`.
- **🎞️ How-to slides in the chat + more kinds of business + the app tour (owner, 2026-12-23: "it can upload short slide on specific questions … how to use
  kelson app, how to use POS, how to add items … 10 seconds or faster"; "It's must promote barcode"; tour "base on industry … hardware, motorcycle shop, car auto supply,
  flower shop, pharmacy"):** "how to use KELSON", "tutorial", "paano gamitin ang pos", "how to add items", "paano mag add ng stocks" answer with a short slide under the
  reply (`zSlideDeck`/`zSlideCard`: app 7 steps that follow the store's kind, POS 5, add products 5; ◀ ▶, swipe, ▶ Play every 2.5 s, "Open it" goes to the screen; kept
  with the message as `slide`). Built into the app: no upload, no internet, no Super Admin step; ~0.75 s on the test computer. Adding stock and barcode questions answer
  the barcode way first. New store kinds (`STORE_KINDS`, sign-up, Settings, Super Admin Accounts): 🔩 Hardware, 🏍️ Motorcycle parts & shop, 🚗 Car / auto supply,
  💐 Flower shop, 💊 Pharmacy / botika, 🏬 Other shop (`shop-*`: goods tools like a grocery; no prescription features, labelled Next in the tour). The KELSON App Tour
  artifact (slug 25b35080-…) has "✨ What's new", the "Save memory: use the phone's own voice" slide and "★ Your business, step by step" (one slide per kind) after
  sign-up, read aloud as slides (`SL`, step type `slide`); the logbook step is gone and the online shop is marked coming soon. A weekly scheduled task (Sundays
  7:31 PM Manila, "KELSON app tour weekly update") updates it. Test: `chatslides.js`.
- **Chat slides speak by themselves, two asks in one, the App Tour on our own site (owner, 2026-12-25: "Fix lower section"; "Auto play sound"; "I want
  to see sales today then how to use pos"; "Dont use Claude ai to view full app tour"):** the chat's lower section fits a phone (chips wrap, ≤128 px; the
  empty box's hint stays on one line; tools a bit closer under 420 px). A fresh slide answer plays by itself once the helper's answer has been said
  (`box.autoPlay`, waits for `talkingNow()`, ≤20 s); ▶ Play / ⏸ as before. English steps play recordings in the App Tour narrator voice
  (`scripts/voice/slides/rec.py lines.json <out>`: Kokoro am_michael, from `window.__kwSlideLines()`, files `tour/v/<fnv8(line)>.mp3`; re-record after any
  `zSlideDeck` text change); other languages, a missing file or no sound in 6 s → the phone's voice. A message with "then / and then / after that / tapos /
  pagkatapos / lalu / kemudian" between 2–4 asks (each 2+ words) is answered part by part, in order (`zSplitAsk`, `ctx.askQueue`). "🎬 Full KELSON App Tour"
  opens the store tour on KELSON's site (`TOUR_URL` = `../tour/` in the site editions, else `https://shop.kelsonstore.workers.dev/tour/`), never claude.ai:
  gh-pages `tour/` = the store tour's page + `a/` (narration), `shots/`, `samples/`, `v/` (slide voices); no Super Admin in it. In every edition from site v214 (Cloudflare after this note reached main).
- **Every lock opens the same 3 ways (owner, 2026-12-23: "We need qr code scanner to activate the pos or password or fingerprint"; "Make it standard to all lock
  accounts"):** PIN / password, 📷 QR ID card, 👆 fingerprint / phone lock (`phoneLockBtn`, the phone checks its own lock; with `kw-storelock` on). Open the POS and
  the POS lock (`approveBox`: `#mgrPass`, `#mgrQr` always shown and takes the owner QR or a staff card, `#mgrPhone` = owner), PIN screens (`pinPad`: `#pinPadQr`
  always shown, `#pinPadPhone` when the KELSON fingerprint isn't set up), Which store? (`switchGate`) and the MVP Sign in (`outSignIn`: `#outPhone`, QR always).
  The PIN box's placeholder is no longer spread out. Chat slides: ▶ Play reads each step aloud like the App Tour and moves on after it; "🎬 Full KELSON App Tour"
  (`TOUR_URL`) opens the narrated tour, and "app tour", "lesson", "aralin", "pelajaran" open the app slide. Tests: `storehours.js`, `chatslides.js`.
- **App Tour in the chat, lesson menu, tour after sign-up (owner, 2026-12-23: "I want this big in the chat KELSON app tour"; "Kelson app tour will also be shown
  after creating the account"; "How to use app / desktop / pos / scan / check sales and more … guide the user"):** the chat slides show the App Tour's real phone
  screens big (`TOUR_SHOTS`, 14 demo-data screenshots, no store or people names, at gh-pages `/tour/` and in the MVP artifact's `tour/`; offline = the emoji).
  A bare "how to use" / "tutorial" / "paano gamitin" asks "What would you like to learn about KELSON?" with 7 choices; decks `app`, `pos`, `scan`, `add`, `sales`,
  `credit`, `desktop`. After "Start using KELSON" the tour opens once and plays (`tourAfterSignup`, `kw-tour-after`). Fixed: since PR 139 every helper answer was
  also drawn as the owner's message (a wrong `else` in the chat's `draw`); slides are now kept with the saved chat. Test: `chatslides.js`.
- **Guided starts, how-to chips, no repeated wording, saved replies by word (owner, 2026-12-23: "what to do / How can I / How"; "in the lower shows how to use pos,
  barcode scanner, add stocks then random change depend on topic"; "Don't forget what's the sales today"; "Change script all the time … use 20 scripts before going to 1st
  … random"; "like Jarvis"; "Super Admin question with 10 answer … word by word a trigger … random"; "Gago … there is a save reply for Gago, then you answer"):**
  a vague start (`VAGUE_RE`) gets choices (store actions + how-to slides). The chat opens with How to use the POS / barcode scanner / add stocks + Sales today?; after
  an answer one how-to chip that fits the topic is added at random (`HOW_BY`, `howChip`). Every wording list is a shuffled deck (`pick`, `kw-zbag`): each one is used once
  before any returns. 20 calm, formal openers (`OPEN20`, our own words; no "Right," / "Alright,"); "zero sales today" leads only sales answers, not profit/trend.
  The Super Admin's saved questions match word by word, any order, rare words weigh more (`netAnsMatch`: 0.6 × share of the saved question + 0.4 × share of the asker's
  words ≥ 0.55, 2 shared words or 1 for a one-word question); their 10 answers come from the deck. Before/after on 20 wordings + 5 unrelated: 18 → 19 found, 5/5 left
  alone both. A bad word stays unanswered unless the Super Admin saved a reply for it. "How to use stocks" → the add-stock slide. Tests: `chatslides.js`, `netanswords.js`.
- **📊 Today at a glance (owner, 2026-12-25: sample dashboard and slides "Net Sales · Gross Profit · Transactions · Voided · Inventory Value", "Sales Trends",
  "Best Selling Products"; ideas only, our own look and words):** Reports opens with `glanceCard`: net sales, gross profit, transactions (→ transaction report),
  voided (amount + % of sales), stock value (qty × cost, → Inventory) and today's best seller; each against yesterday **up to the same hour** (↑/↓ %), with a line on
  why it matters; Store ▾ opens Which store?. Today and yesterday only (open to everyone like today's report). Test: `glance.js`.amp; In every edition from site v218 and the MVP.
- **🧾 Transaction report (owner, 2026-12-24: "report data can help … daily monthly yearly … 1 transaction report look like sample … text only so that user can
  copy it … searchable per transaction per day per week per month per year, can be download"; "just follow philippine law or indonesian if indonesian settings"):**
  Reports → `txnCard`: each sale as a plain-text receipt (`txnText`: store, `Txn YYYYMMDD-NNN` from the day's order, date/time, cashier, lines with price each,
  subtotal, discount, Senior Citizen / PWD with ID and the VAT-exempt part, total, how paid; voided ones marked with the reason; credit sales say "Credit (pay later)",
  never the customer's name) with 📋 Copy; a summary (`txTotals`: transactions, first-last txn no., gross, discounts, senior/PWD, net, by payment, voided) with Copy;
  search by txn no., item, amount, date, payment; Today open, This week / month / year behind the owner PIN (`ownerGate`) with daily (month) or monthly (year) rows;
  ⬇ Download (text) and ⬇ CSV (one row per item, `saveText`: KelsonFile in the phone app, else downloads). Follows the store's country: Philippines (₱, senior/PWD
  lines) or Indonesia (Rp, "Omzet (penjualan kotor)"). It only gives the store's own data for the owner's records: **never name any government office or
  what the data may be used for in the app, code, commits or PRs** (owner's decision). A weekly scheduled task (Mondays 10:17 Manila, "KELSON transaction report weekly rules check") checks
  PH/ID record and receipt rules and updates the report only when they change. Test: `txnreport.js`.
- **📒 Income summary + small-store income tips (owner, 2026-12-24: "help Philippines set up for income tax report"; "promote no tax law for small
  business under micro entrepreneur tips how to do it"; "always check to professional"):** Reports → `incomeCard` (owner PIN): Q1–Q4 and the year
  (`incomeRows`: sales count, gross sales, discounts, net sales, cost of goods sold, gross income, expenses, net income; voided left out), 📋 Copy,
  ⬇ text and CSV, "have an accountant check it". The chat's tax/permit tips (built-in KB, Business Knowledge Pack, the 100 questions) name no revenue
  office: register the business for taxes, ₱250,000 yearly taxable income = 0%, the 8% option (gross sales ≤ ₱3M), the BMBE (assets ≤ ₱3M, free at
  the DTI Negosyo Center, 2 years: no income tax on store income) with how-to steps. `bizLocal` keeps only the store's country in a "Philippines: …
  Indonesia: …" answer and adds "Always check with an accountant or a lawyer" to tax, permit and law answers; `TAX_Q` keeps "income tax" questions
  away from the profit numbers. The privacy notice says "We do not give your data away" (no office named, no wording about selling data; owner, 2026-12-24: "never mention we will sell data"; FAQ F076 asks only about ads). The Super Admin discount rules keep their
  legal basis (owner's choice). Test: `incometax.js`.
- **App Tour: one voice, store copy and Super Admin copy (owner, 2026-12-24: "the voice different on the new update", "put this on super admin", "in the store dont mention super admin", "dont use claude file in super admin just copy the file"):** every tour line is a recording in the original narrator voice (Kokoro `am_michael`, speed 1.0, en-us, 56 kb/s mono mp3 at `a/<md5(text)[:10]>.mp3` in the tour's `AUDIO` map); a new or changed line must be recorded the same way, or it falls back to another voice. The store tour (claude.ai artifact) names no Super Admin or company backend (no Super Admin chapter, flow node or desktop label). The full tour with the Super Admin chapters is a copied set of files on gh-pages `admin/tour/` (no claude.ai link), opened by "🎬 App tour" (`#tourBtn`) in the terminal and the Super Admin app; its screenshots show only a sample store name. The POS screenshots (`c01-sell-pos`, `-2`, `p5-sell-new`, `land-sell` and their `id-` copies) were retaken from the current POS on 2026-12-24 (test page `lock-test.html`, 390×844 at 1.5×, the floating helper hidden, pack photos served locally); their ring/tap boxes moved with them. Neither copy names a revenue office or says anything about selling data.
- **Taglish word list in the everyday chat (owner, 2026-12-23: "Add Taglish to chat"; "does dictionary help the chat?"):** `tglExpand` reads `#kwTaglish`:
  a Tagalog, texting or other-word noun / verb / state / time word ("sukli", "iscan", "tanggalin", "item", "delete", "wifi") also counts as its English meaning.
  App FAQ, business know-how and learned answers add the meaning beside the word; the Super Admin's saved answers swap words for meanings on both sides and
  drop small words (po, ba, pano, ng). Before/after: saved English questions asked in Tagalog/texting 1/10 → 8/10, unrelated 5/5 left alone, English wordings
  19/20 both; the 101 app questions were already right (texting 100/100, Taglish 35/35 both). `window.__kwTglOff` turns it off for tests. Test: `netanswords.js`.
- **Business know-how in the chat + PDFs (owner, 2026-12-23: "full knowledge … marketing, finance, accounting, sales, logistics, data analysis,
  data science, advance business, advance risk management self learning … if phone can't handle put it super admin"):** `data/kelson-faq/build_bizkb.py`
  → `biz-kb.json` (200 answers in 14 topics, `bizkb_more.py` adds store, food & coffee, barber & salon, staff and rules; EN / TL / ID, general guidance only), embedded as `#kwBizKb` and matched on the phone like the app FAQ
  (`kbMatch`, shared with `faqMatch`; 200/200 right first in EN, TL, ID and shuffled). "What is cash flow?" (`KB_DEF`) gets the meaning, never the
  store's numbers. **Phrase notebook** (`kw-zphrases`, ≤300, phone only): a wording the owner carried on from is answered from it next time;
  "mali / wrong / salah" right after forgets it. Signed-in phones without KELSON AI get "🧠 Deeper answer" (the question only, to the Super Admin
  desktop's Gemma 4, answer back in the chat); KELSON AI on the phone answers business questions with "BUSINESS KNOW-HOW" notes. **Plain replies**
  (`metaReply`, owner's video "not smart yet"): "the store is doing fine", "how is your system / latest update / focus on KELSON", "stop using
  Wikipedia". **The internet only for business and store questions** (`WEB_TOPIC`; owner: "users have their own AI and Google search"). PDFs:
  `node scripts/kb-pdf/make_pdf.js <out>` (Business Knowledge Pack + English Reading & Reply Guide, `english_guide.json`; outputs outside the repo).
  Tests: `bizkb.js`, `zweb.js`, `appfaq.js`.
- **Instant answers from the internet (owner's decision, 2026-12-15):** when the chat isn't sure, it looks the question up at once
  (Wikipedia's free search, no key; only the question's words, names, numbers and links taken out, nothing about the store; Google
  needs a paid key, so it isn't used). KELSON AI on the phone (Gemma 4) writes the answer from what was found; without it the chat gives
  the found summary with its source. A good answer is kept on the phone (`kw-zlearned`, `web:true`) and reused with no search; 👎 / "Not
  right" forgets it. Fragments and the helper's own name heard back (`zJunk`) are never searched or sent. Settings switch `kw-zweb`.
  This replaces "phones never browse" for the chat only. The Super Admin terminal falls back to Gemma 4 on its computer (streamed, ≤60 s,
  timed) when Claude AI isn't set up or fails; `/ask` asks Gemma 4 directly. Test: `zweb.js`.
- **Related answers only + internet search read by Gemma 4 (owner, 2026-12-26: "Not related to kelson"; "build it using internet search of gemma4";
  "It's ok to search as long. At its related to the app business"; "How to grow my business it will search on reliable source"):** the app searches the open library
  (`webFind`: Wikipedia, Wikibooks, and Wikivoyage for travel; no key, credited; law and tax add the store's country), drops songs, films, bands and people, and Gemma 4
  (`kw-chat` with `web` pages for a signed-in phone, else KELSON AI on the phone) ignores pages that don't fit, answers in simple words and names the pages it used
  (`used` → "Sources: …"). A how-to or advice question shows KELSON's own tip at once, then "🔎 I also looked it up online" (`lookMore`; only when a page was used;
  counts in the 40-a-day limit). Without Gemma 4 only a "what is…" question shows a page, and only one about that very thing (`wikiAsk`, `wikiFit`); wrong ones a
  phone kept are dropped (`wikiKept`). Gemma 4 with Google's own search isn't used: Google's price list says not available for Gemma 4, and its terms forbid learning from the
  results. **Wrong guesses:** an answer that never names the asked subject or kind of shop (`STUDY_RE`, `KIND_RE`) counts as unsure and is looked up; growth and promotion
  questions never take a loose app answer (`GROW_RE`). Business Knowledge Pack 215 adds good business owner, restaurant, salon and hardware advice and 10 short lessons (accounting basic / advanced,
  finance, management, obligations and contracts, logistics process, critical thinking, logic, data science, tourism; EN/TL/ID, our own words), shown as buttons for "I want learning
  tips"; steps show one per line (`stepLines`); "grow my store" in any Tagalog, English or Bahasa form goes to one answer (`growAsk`), and a Tagalog question gets Tagalog. An entry may carry
  `need` (words the question must have). `gemma_knowledge.js` now puts `biz-kb.json` in the store app too. Tests: `weblib.js`, `zweb.js`, `zlearnnet.js`.
  **Free online Gemma 4 in about 10 s (owner, 2026-12-26: "Super admin gemma4 online. The free"; "Make it fast reply 10 seconds"):** `GOOGLE_AI_KEY` was already set; the first
  real questions failed because Google's free Gemma 4 was full (503) or slower than 25 s. `kw-chat` now asks the smartest model first (order: see Shared learning; Gemini thinks briefly, Gemma 4 not), starts the next at once on a 503 or after 4 s,
  takes the first good answer and gives up at 18 s (then the phone's own answer). Tested against a made-up Google only: `backend/gemma-space/kwchattest.ts`.
- **Terminal answers and shared memory (owner's requests, 2026-12-15):** the Super Admin terminal checks the store chat questions every
  3 s. Each question has an answer box (✨ Gemma 4 fills it; the Super Admin checks it, then "Send to this store" or "Send + save for all
  stores"; phone numbers, emails and links are refused for all stores). Auto-answer never overwrites a draft and never answers a question
  twice (`setAsk(…, onlyOpen)`). Saved answers go to `network/answers` (shared path, question + answer only, ≤500), which every phone reads
  and answers from first, even offline (`netAnsMatch`). Devices get labels USER1, USER2… (this computer only, renamable) and a **KELSON ID**
  (`kwId(uid)` → `K-XXXX-XXXX`, from the account id only), shown in the terminal (find by ID) and on the phone in Settings → KELSON account.
  Kit 1.1.8 opens the terminal in its own app window with a loading screen (no address bar). Tests: `asktest.js`, `terminaltest.js`, `zweb.js`.
- **Terminal auto-answer and history (owner's request, 2026-12-15):** with "Answer automatically" on (the default), Gemma 4 answers new store
  questions by itself. **Answer history** (panel and "show the
  history") keeps every answered question on the Super Admin's computer (`kw-admin-history`, ≤3000; the phones keep only their latest):
  device label, KELSON ID, question, answer, who answered (Gemma 4 / Gemma 4 + research / Super Admin), Gemma 4's time (`gemmaMs`),
  search and "Gemma 4 only".
- **Full power on the desktop, fast mode on phones (owner's request, 2026-12-16):** only with Gemma 4 on the Super Admin's own
  computer (`FULL()` = `st.eng === "local"`): 🧠 it thinks before answering store chat questions, answer drafts and typed terminal chat
  (`enable_thinking: true`, +1200 tokens, ≤180 s; the thinking stays in llama.cpp's `reasoning_content` and is never sent; the answer is
  marked `thought: true` and 🧠 in the history). **Think mode picks itself (owner, 2026-12-23: "Fast for simple questions and Think for hard ones"):** the Gemma 4 panel's 🧠 Think mode (`kw-admin-thinkmode`: Auto (default) / Always think / Always fast); Auto thinks only on hard questions (`HARD`: why, what to do, should I, compare, plans, money, loans, tax, permits, law, staff, prices, profit, risk; or 16+ words or 2+ questions) and answers the rest right away (~8 s vs ~1 min on the test computer). Test: `admin-terminal/thinkpicktest.js` (10/10 simple → fast, 10/10 hard → think); typed chat remembers 30 turns
  (phone 6). The panel shows which Gemma 4 size is loaded, its memory
  (context) and the last answer's speed (`gSpeed`). Linked to the desktop or on a phone, Gemma 4 stays in fast mode (no thinking, short
  memory). Kit 1.2.0 gives Gemma 4 more memory on the desktop (8K under 10 GB, 16K with 10 GB+, 32K with 32 GB+), and Mac/Linux now
  fetch the newest terminal page at start like Windows. Measured on the 4-core test computer with E2B: a store answer 8 s fast, ~59 s thought through; a bigger desktop is faster.
  **📊 Answer quality** (in Answer history, from this computer's history only): questions asked again and again that aren't saved
  for all stores ("Check + save for all" fills the box), Gemma 4's average and slowest times, how many were thought through or researched.
  **Saved answers older than 90 days** show "⏳ check again" (prices, fees, permit steps change); "✓ Still right" renews the date.
  Tests: `asktest.js` (default fast; `THINK=1` full power), `terminaltest.js`.
- **Accounts panel in the terminal (owner's report, 2026-12-16: "I cannot see the accounts"):** the Overview's Accounts tile opens
  "Accounts": every account with a linked phone (`kw_owners` + its store summary `stores/<sid>`): KELSON ID, store name (SAMPLE for
  demo data), area, branches, products, last active, joined, plus how many signed up without linking a phone. No emails or passwords
  (they stay with the sign-in service). Test: `terminaltest.js`.
- **Gemma 4 link: desktop first, phone when it is off (owner's decision, 2026-12-15):** the Super Admin terminal page also runs as the
  Super Admin app on a phone (`APP`: the Android shell or any page with `window.kwAI`). Every Gemma 4 call goes through `gfetch`:
  `engine()` picks Gemma 4 on this computer (`local`), else the Super Admin's **desktop** while its terminal is open (`desk`: the phone
  puts the request in `admin/link-phone`, the desktop answers it with its own Gemma 4 into `admin/link-desk`, heartbeat every 14 s,
  fresh for 45 s; admin-only paths, no store data, results kept 3 min), else **Gemma 4 on the phone** (`phone`: `kwAI.ask`, KELSON AI
  download from the Gemma 4 card). It switches by itself both ways. A linked phone doesn't auto-answer store questions (the desktop
  does); with the desktop off the phone does. Hearing retries once when Gemma 4 repeats the instruction instead of the words.
  Test: `admin-terminal/linktest.js` (two pages, one hub, real Gemma 4).
- **🧪 Demo store (owner's request, 2026-12-16):** Settings → 🧪 Demo store (main store only) fills this device with 95 sari-sari
  products (`DEMO_SKUS`: the MVP's own 50 with units and barcodes, then everyday items; demo prices; a product the main store already sells is not doubled), opening stock (a few low on purpose), sales from the 1st of the month 3 months back to today with deliveries when an item runs low (owner, 2026-12-24: "real number on reports for the last 3 months and this month … all branch"; new sales add on top), and 4 demo branches (Burger & Fries 1357, Coffee Shop 2468, Barber Shop 3579, Salon 4680; each with its own menu or services and sales), in one save (`LDB.putMany`). Everything is marked `demo: true`; the store summary says
  `sample: true` so the Super Admin can hide it; "🔄 Update demo" replaces an older demo with the newest list; "Remove demo data" takes it all away and leaves real records. Data stays on the device
  like any store data (nothing is put into the database for it). Test: `demostore.js`.
- **Chosen at sign-up, shown in Settings; Home by industry (owner, 2026-12-20):** the country and the business type (`#su-biz`, `STORE_KINDS`)
  are picked when the account is made; Store settings only shows them (`#countryNow` with that country's languages, `#bizNow`). A store's
  kind is set when the store or branch is made; ✏️ Edit store on the Branches page fixes one ("Which store?" only opens stores). Home icons follow the kind (`homeTiles`):
  sari-sari/grocery = goods tools; food/coffee = Kitchen, Menu, ingredients first; barber/salon = Services, Staff incentives, Staff &
  attendance, supplies. Stock and low stock stay for every kind. The 5% basic-necessities and Medicines cards are for sari-sari/grocery
  only; the self-order kiosk for food and drink only. "Apply for credit" is gone from Settings (a waiting application can still be
  withdrawn); the 🧪 Demo store card shows only in the Demo app, the shared preview, or to remove demo data. The store summary
  carries `biz` (and each branch's `biz`), and the Super Admin's Accounts table shows Country and Kind. Test: `homekind.js`.
- **Reminder pop-ups off until turned on, and silent (owner, 2026-12-20: "remove reminder pop up make it silence", then "stop showing …
  allow settings to work"):** low-stock, expiry, reminder and supplier-order pop-ups are off until the owner turns them on in Settings
  (`kw-stockalert3`, `kw-reminders3`, default off; new keys so earlier choices don't bring them back). Settings is the only switch:
  coming back to the app shows nothing while it is off, and a choice holds for the visit even where the browser blocks storage. When on
  they never make a sound by themselves (no chime, vibration or automatic voice; notifications `silent: true`); 🔊 plays it.
  Tests: `expalert.js`, `reminders.js`.
- **Online store setup reaches the device (owner, 2026-12-20: "I cannot see the branches"):** the store lives on the device after the
  first move, so `pullOnlineSetup` copies a setup made online (main store name and kind, branch list, branch profiles and their menus or
  services) into the device once whenever the online `store/setup` mark `{v}` changes (`kw-setup:<user>`). It only adds and renames:
  sales, stock and the device's own products stay, and branch PINs already on the device are kept. Test: `setuppull.js`.
- **KELSON Demo app (owner's request, 2026-12-20):** a third Android app, `com.kelson.demo` ("KELSON Demo"), from the same shell
  (`android-app/demo/`: own manifest and `strings.xml`; `DEMO=1 sh android-app/build.sh` → `KELSON-Demo.apk`; `publish_apk.py … demo` →
  `demo-apk/`, own version codes 1, 2, …). It shows the same `app/` screens; `KelsonApp.edition()` = "demo" sets `window.__kwDemoApp`
  (`shim.js`). After sign-up it loads the demo store by itself once (owner PIN 2580 if none; owner, 2026-12-20: the main
  sari-sari store, no Dine-in, + 1357 Burger & Fries, 2468 Coffee Shop (both Dine-in/Takeout), 3579 Barber Shop, 4680 Salon (staff
  incentives 20% / 15%); an older Branch 1–6 demo is replaced by itself once) and Home has no demo card
  (removed, owner 2026-12-22): the account, Choose store, Change password and Log out are in the KELSON menu, the demo PINs (`#demoPins`)
  and Update demo in Settings → Demo store. **Never mixed with the real store app (owner, 2026-12-22: "dont mix demo app real app"):** it sends no store
  summary to the account, never pulls the account's online store setup (`pullOnlineSetup`), refuses a real store's backup, and its backups carry
  `edition: "demo"`, which the real app refuses. **Pretend log-in (owner, 2026-12-22: "fake info, show fake details, don't skip the process"):** every screen stays
  (welcome, country, Create account's 4 steps, store setup), filled with made-up details (`DEMO_FAKE`); no account is made and nothing is sent. Test: `scripts/offline-edition/phonedemo.js`.
- **Forgot password and repeat sign-up (owner's report, 2026-12-16):** "Create account" with an email that already has an account says
  so (a Super Admin email's repeat sign-up gets no email from the sign-in service: `identities: []` → `exists`). Sign in → "Forgot
  password?" (`H.recover`) asks the sign-in service for a reset email whose link opens gh-pages `/reset/` (source
  `scripts/offline-edition/reset.html`: takes the key out of the address, saves a new password ≥8, nothing else). The old encrypted
  backup stays locked with the old password; on "password changed" the sign-in offers "Continue without the old backup". Delivery
  depends on the project's email sender and allowed redirect URLs (Supabase dashboard). Test: `scripts/offline-edition/accounttest.js`.
- **Phone app fixes (owner's reports, 2026-12-16):** the downloaded app is the owner's own copy (`window.__kwOwnDevice`, set by `shim.js`),
  so the copy protection (Confidential watermark, lock screen when the app loses focus, no text selection) stays only in the shared
  online view. Every phone (touch screen) and cheap devices (`DEV.tier` light → `html.lite`; owner, 2026-12-20: "fix the lag") get no spinning helper ring or blurred header. Tap **KELSON** at the top
  (`#brandMenu`): account + KELSON ID, 🏪 Choose store / branch, Settings, Sync now, 👆 fingerprint on/off, 🚪 Log out / Sign in.
  **Log in with fingerprint** (APK 42+, Android 9+; `KelsonBio.java` = Android's own prompt, the app never sees the fingerprint):
  offered once after a password sign-in; with it on, Log out only locks the phone (the sign-in waits in the app's key store, never
  synced, no server log-out) and "👆 Log in with fingerprint" opens it again (a long-expired sign-in asks for the password once);
  a full Sign out in Settings turns it off. **Which store?** (`storePicker`) after every log-in when there are branches: each store
  with its name and kind; a coffee shop branch opens with its coffee menu, POS and Dine-in/Takeout. The demo's Branch 2 is now a
  ☕ coffee shop (menu items with choices, dine/take sales). Tests: `storepick.js`, `demostore.js`, `scripts/offline-edition/phone{protect,menu,bio}.js`.
- **Passwords without email (owner's requests, 2026-12-16: "Forgot password use fingerprint", "Fingerprint is the best option to
  change password"):** on a phone with no fingerprint, the phone's own screen lock (PIN / pattern) stands in (`KelsonBio.kind()` = "lock",
  Android 10+, APK 43). KELSON menu → 🔑 Change password asks for the fingerprint / screen lock first (`H.bioCheck`), then the new
  password (`H.changePassword`: sign-in service + a new backup key, the store backed up again with it). Forgot password with
  fingerprint log-in on: no email, the fingerprint opens the account, then a new password. Otherwise the reset email; the app takes its
  **6-digit code** (`H.recoverCode` → `/auth/v1/verify` type recovery), the link still works too. The code only arrives once the owner
  adds `{{ .Token }}` to Supabase → Authentication → Emails → Reset Password. The "KELSON · Confidential" watermark is gone everywhere
  (owner's request). Tests: `scripts/offline-edition/phonepw.js`, `accounttest.js`.
- **Sign-up, accounts and the phone's lock (owner, 2026-12-20; our own look, never another app's design or name):** a new phone first
  shows 4 welcome slides on a tech background (`welcomeSlides`, `kw-welcome-seen`), then the country. Create account opens `signupFlow`
  (4 steps: You → Store → Account → Security): name, mobile (optional), store name, kind, city, email, password; **no OTP and no email
  check**. The details go with `kw-signup` into `private.kw_profiles` (migration 0012) for the Super Admin; never the password. Store
  set-up is prefilled (`kw-su-prefill`). **The phone's lock** (`phoneCheck`): fingerprint, face, PIN, pattern or password, checked by the
  phone itself (Android: `KelsonBio`, APK 45+ offers fingerprint or the screen lock; iPhone/browsers: WebAuthn platform check = Face ID,
  Touch ID or passcode). KELSON never sees or keeps them; the app says so (`phoneLockNote`). It is asked before opening a store from
  "Which store?" (`storeGate`, switch `kw-storelock`, on by default; when it passes the store's PIN isn't asked), before Change
  password and before the recovery QR (`confirmOwner`: the phone's lock, else the account password). **Recovery QR** (Settings →
  KELSON account): `KELSON-RECOVER-…` shown once to print (the phone app can't print, so it asks for a screenshot, `#recQrShot`); only its SHA-256 is kept (`kw_recovery_set`); Forgot password → "Use my
  recovery QR" (`recoverQrDialog`, function `kw-account` "recover": works once, 10 wrong tries/hour/address). **Super Admin terminal →
  Accounts**: every account with its sign-up details (`kw_admin_accounts`), search, 🔑 Default password (one-time `Kelson-XXXX-0000`,
  shown once; the owner must choose a new one at sign-in, `must_change`) and 🗑 Delete (type the email; synced store data go too).
  Super Admin accounts can't be reset or deleted there. Tests: `scripts/offline-edition/phoneaccount.js`, `suites/phonelock.js`.
- **Expiry and batch from GS1 codes (pending list, built 2026-12-21):** a GS1 DataMatrix / GS1-128 / GS1 QR code (or typed
  "(01)…(17)…(10)…") is read on the phone, no internet (`gs1Parse`: (01)/(02) product code with its check digit, (17) expiry or (15)/(16)
  best before, YYMMDD with day 00 = last day of the month, (10) batch, (21) serial, (30)/(37) count). Every scan result goes through
  `gs1Code`, so a GS1 code always becomes the plain product code (never saved as a barcode) and its expiry/batch wait in `lastGs1`. In POS
  it just sells the product; scanned elsewhere, Track expiry opens filled in (product, date, batch) for the owner to check, and no photos
  are needed then (`source: "gs1"`, `batch` on the expiry row, shown in the list). Track expiry → "Scan the code on the pack", and "Read the
  date" tries the code in the label photo before KELSON AI. ZXing's `decode(img, hints)` replaces the reader's hints, so each call passes
  `gs1Hints` (ASSUME_GS1 only: GS1-128 keeps its separators; same formats and speed as before; the reader's own TRY_HARDER/format list was
  never applied, a separate change that needs a before/after run). The barcode scanner site (gh-pages `app.js`) doesn't read DataMatrix yet
  (Next). Test: `gs1expiry.js`.
- **Forecast: demand 2 weeks ahead (pending list, built 2026-12-21):** Reports → "📈 Next 2 weeks (forecast)" (`forecastCard`): expected
  units and sales, a bar per day, products that will run out (day under the name) with a suggested order (2-week estimate + √estimate
  reserve − stock), and "Checked on your last 2 weeks: off by X% (simple average: Y%)". Worked out on the phone from the store's own
  sales (`forecastDemand`: recent pace × the store's day-of-week pattern × payday days, PH 15th–16th / 30th–1st, ID 25th–1st × damped
  trend; pooled day patterns shrunk toward no effect). The store's own last 2 weeks pick the way (`FC_MODES`: steady, trend, plain
  average; `storeForecast`). Needs 2 weeks of sales. Restock tips use its run-out days. Backtest `scripts/forecast/backtest.js`
  (simulated stores, 2 unseen weeks): auto-pick 12–18.6% off vs the plain average 13–20%; ~1 ms for 40 products. Not yet checked on a
  real store's sales. Test: `forecast.js`.
- **Scanner: back camera only, light and beep (owner, 2026-12-21: "remove the front camera idea", "no flash light and sound"):** the live
  scanner (`liveScan`) reads with the back camera, hidden (👁 Show camera to see it); the front-camera option was removed (an old
  `kw-scanface` is ignored; QR card scans use the back camera too). The flashlight turns on by itself when the camera has one (💡 Light
  on/off, `kw-scanlight`), and every read beeps (sound unlocked by the tap that opened the scanner), vibrates and flashes the light and
  screen, like the scanner site. Test: `backscan.js` (CAM=<code .y4m>, CODE).
  **Fast from any angle, close or far, and in shadow (owner, 2026-12-21):** with the phone's own reader (BarcodeDetector, any angle) it looks
  at the full camera picture every frame (~30 ms apart), the middle zoomed 2× every 3rd look (far codes) and a shadow-evened middle every 6th;
  the slow backup reader only every 6th look (it used to run after every miss). Without the phone's reader the backup reader takes turns:
  middle, whole, zoom 2×, turned ±45°, shadow-evened. **Shadow fix** (`evenLight`): each pixel ÷ the paper's white level in small blocks;
  it reads twice (8- and 6-px blocks) and keeps a number only when both agree (one 12-px pass misread a hard shadow as another valid code).
  Before → after on made-up clips (backup reader, 4-core test computer): near 0.2 → 0.2 s, tilt 20° 0.2 → 0.3 s; far, tilt 45°, soft /
  medium / hard shadow not read in 20 s → 0.3–0.7 s; ~8 ms per shadow pass. Not checked on a real phone yet. Test: `scanangles.js`
  (clips from `make_scan_clips.py <barcode.png> <folder>`, kept outside the repo).
- **Shop link with the store's name and a ready post (owner, 2026-12-21):** Online shop & chat makes a ready post to copy (`shopPostText`:
  🏪 STORE NAME, the owner's own lines `shop.post`, delivery, payment, hours, address, then the link; our own wording, never another shop's).
  No link is made without a WhatsApp, SMS or Messenger, since customers order there. **Short link (owner: "the link is too long"):** a
  signed-in phone app keeps the shop's list online (`__kwHub.shopPublish` → `kw_shop_publish`, migration 0013; owner-only, ≤5 shops,
  ≤400 KB; only what the customer page shows) and the link is `…/kwaderno/shop?<store-name>` (`shopSlug`; a name another store has gets
  -2, -3…; kept in `shop.slug`). Making the link again updates the same link. `shop.js` reads `?<name>` with no # from `kw_shop_get`
  (public read). Without the phone app (claude.ai preview) the long `shop.html?<name>#z…` link stays, with a note. **No sign-in needed, no message box (owner, 2026-12-21: "dont show that just put short link"):** without a signed-in phone app (the MVP too), the list is saved with the store's own random key (`sh.pubKey`, 64 hex, kept in the store's own data; `keyShopHub` → `kw_shop_publish_key`, migration 0014: only the same key changes that link; 3 new shops per address per day, 5 per key, 3000 keyed shops in all; a signed-in save never takes over a keyed link). If KELSON online can't be reached (claude.ai blocks the MVP's own connection) the MVP opens gh-pages `/save/` (source `scripts/offline-edition/shopsave.html`) for a moment with the key, name and list after `#` (never sent to a server; the page clears the address), which saves it and closes itself; the short link shows. A blocked pop-up shows the long link. **A refused sign-in ends (owner's phone, 2026-12-21):** when the sign-in service refuses the phone's renewal (4xx), `shim.js` marks the session `dead` (`status().signedIn` false, `ended` true), stops asking (it was retried every 2 s) and shows Sign in; store data stay. Test: `scripts/offline-edition/phoneended.js`. **📘 Post on Facebook**
  only (owner's choice): copies the ready post and opens Facebook's own share page with the link. Online orders into the POS
  and the buyer ↔ store order chat: see 🛒 Online orders + order chat (migration 0015). Tests: `shoptest.js`, `shortlink.js`.
  **Shortest form, …/<store-name> (owner, 2026-12-21):** gh-pages `404.html` is the shop page, so a store name that isn't a file opens its
  shop (`shop.js` reads the last path part). **Cloudflare** (project `kwaderno`, Workers Builds from `main`): root `wrangler.jsonc` clones
  gh-pages into `.cf-site` at build time and serves it (`not_found_handling: 404-page`); a gh-pages change reaches Cloudflare on the next
  `main` push. Shop links are `https://shop.kelsonstore.workers.dev/<store-name>` (`SHOP_URL`, owner 2026-12-21: no GitHub name in the link; the Worker is named `shop` in `wrangler.jsonc` and in the Cloudflare dashboard). Names that are site files or folders get `-store` (`SHOP_TAKEN`). The shop page ignores a first `?` part with `=` (Facebook's `?fbclid=…`), so a shared link still opens the store. The customer shop page (`404.html`, `shop.html`) never shows the 🔒 view-only cover (its `hide` does nothing). **Delivery and payments (owner, 2026-12-21):** Online shop & chat → `shipPayCard`: up to 6 delivery choices (name + fee, blank = the courier tells; quick + Pickup / Our own rider / Courier; `sh.dlo`), cash on/off (`sh.cod`), the store's own **QR Ph** picture (`sh.qr`, shrunk to 480 px, ≤140 KB; KELSON adds no fee or limit) and up to 3 bank accounts (`sh.bk`). They go in the shop list as `do` and `pm` (`shipPayData`); the shop page asks "How to get it" (fee added, address only when not pickup) and "How to pay" (QR shown with Save QR; bank name, account name and number with Copy), and the order message carries both. All public on the shop page; the customer sends the payment screenshot in the chat. Tracking links per order need orders online (Next). Test: `shoppay.js`. A gh-pages change reaches Cloudflare only after a `main` push. The long fallback link and the `/save/` page use the same address.
- **Online shop payments and terms (owner, 2026-12-21: "not an official receipt", "we are not liable for any scam or fraud", then "lets just
  have inventory, sales, they mark up its already payed"):** kept simple: POS → E-wallet → tick "🛒 Online shop order" (`cart.online` → sale
  `channel: "online"`) → **Paid ✅** (the E-wallet charge button). Stock and sales update like any sale. No screenshot, no swipe, no "not checked"
  flags (an earlier screenshot + swipe version was removed at the owner's choice). The note (`PAY_NOTE`) says KELSON doesn't check payments; the
  receipt says "🛒 Online shop · ✅ Paid" and every slip "Order slip · Not an official receipt". **Terms** (`SHOP_TERMS`): the owner ticks them before
  a shop link is made (`sh.terms` = when); the customer page shows them (`#shopTerms` in shop.js), a "the store checks your payment" note for
  QR/bank, and the order message says "Payment: to be checked by the store" and "Order slip · Not an official receipt". Not legal advice: have a
  PH lawyer/accountant check the wording. Test: `payproof.js`.
- **Online shop on hold (owner, 2026-12-21: "hold online selling icon for now lock it put comming soon"):** the Home tile (`#shopSoon`),
  Settings' `#openShop` and the `#home-shop` screen show "🔒 Online shop: coming soon" (`SHOP_SOON()`); everything below stays built. Shop links
  already made keep working for customers. Tests unlock it with localStorage `kw-shop-beta` = "1". Test: `msshop.js`.
- **Messenger for the online shop (owner, 2026-12-21: "facebook messenger link or facebook page messenger … with out orders que"):** the
  owner pastes any Facebook Page, m.me or messenger.com link (or a username) in Online shop & chat; `msName` (same rules in shop.js) keeps only
  the m.me name (`#msHint` shows it, or "Can't read this link" for share links). "Messenger only" (`sh.msOnly` → `ct.mo: 1`, no wa/sms in the
  list) shows one "💬 Order on Messenger" button (`#msGo`). Tapping Messenger copies the order first and says "Order copied. Paste it in the
  chat." (`#msCopied`): m.me's pre-filled text isn't officially supported and is often dropped. KELSON keeps no order list and sends nothing
  through Meta (no bot, no API); our own look, no Meta logo. Test: `msshop.js`.
- **QR codes and the POS (owner, 2026-12-21):** Store settings → 🔳 QR codes (`qrCodesCard`) shows the recovery QR (signed-in phone
  app; the claude.ai preview says it is made in the phone app) and says staff QR cards are in the POS now (`#qrStaffWhere`). Every kind of
  store has the POS hours bar and opening (`opsOn() = true`). A staff QR card has **one** code (`KELSON-POS-…`, only its hash kept) on a
  **tech-style ID card**, CR80 size 85.6 × 54 mm (`idCardHtml`, `ID_CSS`), shown first; after "✅ Looks right, show Print" (`#qrOk`, owner 2026-12-21): 🖨 Print (ID size, `@page 85.6mm 54mm`) or 💾 Save the card
  (a printable .html file). **Front camera reading (removed from the app 2026-12-21; the scanner site keeps it):** looks rotate
  middle / whole / middle careful / middle mirrored / 70% close-up careful; "careful" = ZXing TRY_HARDER (~0.5 s a look on a 4-core
  computer vs ~0.05 s), a dark picture turns the screen white as a light. The scanner site (`app.js`) uses TRY_HARDER on 2 of 5 looks
  with the front camera. Measured on made-up mirrored, dim, blurred clips: a small EAN not read in 40 s before, read in 22 s after;
  the blurriest clip is still not read. Not checked on a real phone yet. Tests: `qrsettings.js`, `storehours.js`, `frontscan.js`.
- **Find by photo, Quick add, name box, Fill in (owner's videos, 2026-12-22: "get some idea … ours is better"; ideas only, our own
  look and words):** every photo is compared on the phone, nothing sent (`photoSig`/`sigDist`: shape dHash + a 12-bin hue histogram
  with soft bins + a 4×4 colour grid, `SIG_V` 2; ~2 ms a photo; kept on the product as `ph`). **POS → 📷 Photo** (`photoFind`):
  "Is it one of these?" with the 5 closest products (or type the name); a tap adds it to the sale. **Products → 📸 Quick add**
  (`quickAddPhoto`): snap or pick a photo; saved at once as "No name yet N" (`noName: true`, price 0); a look-alike at distance ≤
  `SAME_D` 0.22 first asks "Already in your store?" (This one / No, it's new). Before/after on 35 real pack photos × 3 made-up
  re-takes (moved, turned, lighter/darker, blurred), kept outside the repo: right product first 104/105, top 5 105/105 (shape only:
  77 and 98); same pack caught 91 → 100/105 after the soft hue bins, 8/105 other packs asked "same?" (one tap). Not checked on a real
  phone yet. **🏷️ Name box** (`nameBox`): pops up on Home once per visit while products have no name (`nameBoxSoon`; "Later" holds
  for the visit), also from the Products banner (`#nbOpen`) and Quick add. KELSON AI on the phone (Gemma 4, offline; `aiNameLater`,
  one photo at a time, `NAME_PROMPT`) reads the name off the pack; `cleanAiName` drops "unknown", numbers, links and tidies to a
  SKU universe name (`skuFind`). It is only a guess ("✨ please check") until the owner taps Save; a name the store already has is
  warned (`dupName`) and asked again at Save. Not timed on a real phone yet. **✏️ Fill in** (`bulkView`): Names / Prices / Costs
  in one list, each box saves when you leave it, profit shows at once, Enter goes to the next box, nameless and ₱0 items first.
  **No ₱0 by mistake:** adding a goods product with no price at the POS asks "How much is it?" (`askPriceThen`) and saves it. Bundle
  prices ("2 for ₱3") and sizes of one product are Next. Test: `photoadd.js`.
- **📷 KELSON's photo reader, TensorFlow.js (owner, 2026-12-23: "TensorFlow.js photo find … superadmin will have SKU universe so that all phone
  account will learn"; "use latest model 2024 up"):** MobileNetV4-Conv-Small (Google, 2024; timm weights, Apache-2.0; `demo/LICENSES/mobilenetv4.txt`)
  on the vendored TensorFlow.js 4.22.0 turns a photo into 960 numbers on the phone (`pfEmbed`, int8 text `emText`; runner `pfBuild`). The files are
  made by `scripts/photo-reader/convert_mnv4.py <out>` from pinned huggingface.co files (`pins.json`; it checks the graph carries timm's own weights,
  drops the classifier, float16) and served from gh-pages `/ai/pf4/` (2.5 MB, Apache LICENSE beside them; github.io first, Cloudflare second), SHA-256
  checked by the app, kept in the cache `kw-engine`. Before/after on 80 real pack photos (Open Food Facts PH) × 3 made-up re-takes, kept outside the
  repo: right product first 174 (old shape/colour) → 240/240 (0.7 × reader + 0.3 × shape/colour, `pfNear`; MobileNet v1 2017 gave the same).
  "Already in your store?" (`pfSame`: ≥ 0.76 and ≥ 0.04 above the next). Product numbers on the phone (`kw-pfem`, keyed by reader); confirmed views
  `kw-pfmem4` (≤3). Waits at most 6 s for the first download, else the old match; background learning on Wi-Fi only (`pfWarm`). **SKU universe:**
  Super Admin → SKU universe → 📷 Fingerprint (numbers only, never the photo; `ems`, ≤5; an older reader's are replaced) → every phone offers "Not in
  your store yet" (`skuPhotoNear`, ≥ 0.68, ≤3) with ➕ Add. Stores sending their confirmed fingerprints up for approval: Next.
  **⚡ Shelf check (TF.js #3, cheap phones):** Shelf Scan → ⚡ Quick check (`shelfReadPhoto`), also used by itself when the phone has no KELSON AI and no
  online reading: windows 0.45 and 0.7 of a row's height, step 0.15, compared with the store's photos, confirmed views and SKU universe fingerprints
  (`shelfCatalog`); a window names a product at ≥ 0.80 and ≥ 0.03 ahead of the next (one window alone ≥ 0.85); neighbours merge into one box; counts
  are an estimate; nothing saved until Save. **Shelf Scan never uses Claude (owner, 2026-12-24: "Super slow"; "No don't use Claude"):** without KELSON AI on the phone, the parts go only to KELSON's Gemma 4 readers (`kwReadServer.shelf` → `kw-read` kind `shelf`, Gemma only like `text`), 3 at a time (6 parts ≈ the time of 2); the claude.ai app, no reader, or no answer → the offline ⚡ Quick check. Test: `shelfonline.js`. Made-up shelves from the 80 packs (store sells 40): v4 21/31 found, 3 wrong names vs MobileNet v1 20/31,
  12 wrong; 8 shelves: 37/56 found, 6 wrong. Only finds products with a photo. ~40-50 s a 4-row shelf on the 4-core test computer (no graphics chip);
  not timed on a real phone. Test: `pfind.js` (PACKS=<pack photos> MODEL=<convert_mnv4.py output>, both outside the repo). `auditgemma.js` already
  failed 5 checks before this change.
- **Bulk prices, price levels, quick quantity, stock tiles, busiest hours (owner's videos, 2026-12-22: "get idea … our POS is the best"; ideas
  only, our own look and words):** a product may have **bulk prices** (`p.tiers = [{min, price}]`, typed "10+ 17.50, 50+ 16", `tierParse`/`tierFormat`)
  and **Wholesale / Member / VIP prices** (`p.lv = {w, m, v}`) in the product form (💲 details, `#pf-prices`). In the POS, ⋯ on a sale line
  (`lineDialog`) sets the quantity (¼ ½ ¾ for loose goods by the kilo, +1 +5 +10 +20, or typed) and that line's price level (`cart line .lvl`, only the
  levels the product has); `effPrice` uses the lowest of the regular, level and bulk price, `cartCalc` applies it, and the sale keeps the price
  used (the line shows "Bulk 10+" / "Wholesale"). Products shows **All / In stock / Low / Out** tiles (`#stockTiles`) and sorts A–Z, Fast moving
  (last 14 days) or Stock low → high (`productSort`). Reports → **🕐 Busiest hours** (`busyHoursCard`): sales by hour with the busiest and
  quietest hour and a plain tip. **Customer price** (owner, 2026-12-22: "build all … don't destroy ours"): a customer may have a price level
  (`customer.level` w/m/v; set in + New customer and on the customer's page, `#cdLevel`); checkout's "👤 Customer price" (`#priceCust`,
  `cart.priceCust`; picking a credit customer with a level sets it too) makes every line without its own level use it (`custLvl()`);
  ⋯ can still change one line (Retail there is kept as `lvl: ""`); the lowest price still wins and the sale keeps `priceLevel`.
  Reports → **🏆 Top products** (`topCard`): top 5 by units / money / profit for the period, and goods with stock but no sales in it
  with the money sitting on the shelf. **Bundles** ("3 for ₱10", `p.bundles = [{n, price}]`, `bundleParse`/`bundleFormat`, `#pf-bundle`):
  whole bundles at the bundle price, biggest first, the rest at the regular price (`bundleTotal` inside `effPrice`; the line keeps the price per
  piece). **Below-cost warning** (`belowCost`): saving a product whose regular, level, bulk or bundle price is under its cost asks "Below your
  cost" (Save anyway / Fix it). Level names are our own (owner, 2026-12-22: "not identical"): Regular, Wholesale, **Suki price**, **Special
  price** (keys w/m/v unchanged). **Sizes of one product** (owner, 2026-12-22): Products → ✏️ → "📏 Other sizes" sets a group (`p.grp`, e.g. Shampoo) and a size
  (`p.size`, Sachet / 170 ml); POS shows a group of 2+ as one photo ("Shampoo · 2 sizes", `sizeGroup`) and a tap asks "Which size?"
  (`tapP`, `#sizePick`); each size stays its own product (price, stock, barcode), so scans, stock and reports are unchanged; search
  shows every size. **Supplier order from the forecast:** Reports → forecast → "📋 Make a supplier order" (`orderMsgDialog`): a ready,
  editable message (amounts, unit, estimated cost) to Copy, Share or SMS; nothing is sent by itself. Tests: `pricetier.js`, `forecast.js`. Test: `pricetier.js`.
- **🔴 Live sale: archived for a later project (owner, 2026-12-23: "live selling remove that not the online shop"):** no Home icon and no screen in
  any edition (`LIVE_ON()`, open only with localStorage `kw-live-beta` = "1", which `livesale.js` sets); the code below stays parked; the chat's app
  answers say it is set aside (Next). The online shop is unchanged.
- **🔴 Live sale, no voice (owner, 2026-12-22: ideas from live-selling videos, our own look and words; "No voice it will lag"):** Home →
  🔴 Live sale (`viewLive`, `home/live`). The video goes out on the platform's own live (Facebook / TikTok / Shopee / Lazada); customers talk
  there, never in our chat. Pick products in order (MINE 1..N), where, and a card theme (`LIVE_THEMES`: Plain, 12.12, Payday, Christmas, New
  stock). Typing "Ana 12 x2" / "Ana 12 2" / "Ana x2" (= the item on the card) (`lvParse`) holds stock at once: left = stock − waiting orders
  (`lvLeft`), more than is left is refused. 📋 Paste comments (`lvParseComments`, only "MINE" lines) and 📷 a comments screenshot (KELSON AI on
  the phone, `LV_COMMENTS_PROMPT`) give a list to tick first (`lvConfirm`); nothing is added unchecked. Buyers list: 📋 copy-ready message
  ("Order slip · Not an official receipt"), Paid ✅ (cash or e-wallet) = a normal sale with `channel: "live"`, `via`, ✕ cancel frees the stock.
  💡 What to say: lines from the real price, stock and bundle (Tagalog / English / Bahasa; KELSON AI writes new ones), only to read: KELSON never
  speaks or posts. Flash timer 1/3/5 min, live price. 📺 Card screen (full screen: price, MINE code, real stock left, next items); the public card
  (no buyer names) goes to the shared path `livecard/now` so a tablet signed in to the same store shows it ("Show the card here"). The session
  (`lives/current`) stays on this device; an ended live keeps no buyer names. POS checkout asks "Where is this order from?" (`cart.via`).
  Reports → 📣 Sales by channel (`channelCard`). Next: stream from the app (APK + stream key, kept on the device only), backgrounds/scenes,
  reading comments automatically. Not checked on a real phone. Test: `livesale.js`.
- **🔑 Owner QR (owner, 2026-12-22: "put it all in MVP, real app APK, demo app APK"; "it can also use to log in to
  other branches"; "once log in this will only show unless you logout … the next log in need password or qrcode"; "if only one store 1 store
  will show"):** Store settings → 🔳 QR codes → 🔑 owner QR (`pinRecMake`, `KELSON-PIN-` + 24 chars; after the owner PIN, or the phone's lock
  when there is no PIN; only `sha256("pinrec:"+code)` kept in `store/branches.pinRec`; shown once to print / save / screenshot, `qrShowOnce`).
  It works offline in the MVP, the store app and the Demo app: every PIN screen (`pinPad`) gets "Scan the owner QR" (opens any store or branch,
  like the owner PIN, reusable); the MVP's Sign in takes it (and staff QR cards); Forgot PIN? → "Use my PIN recovery QR" (`pinRecUse`) clears the
  PINs and fingerprints on this device (never sales or stock), uses the QR up and asks for a new owner PIN. "Which store?" always lists
  the main store and every branch (owner, 2026-12-23: "what happen to other branches … bring it back asap"; the one-store-per-log-in list is gone).
  **Every store asks who you are** (owner, 2026-12-23: "every store need password or Qrcode scanner", "Qrcode scanner will read the qr id"):
  picking any store, right after log-in too, opens `switchGate`: owner PIN or a manager's / supervisor's password, 📷 Scan the QR ID card (owner QR
  or staff card), or 👆 the phone's lock (when `kw-storelock` is on); with no owner PIN yet it offers to set one. No QR codes button in "Which store?"
  or the KELSON menu (owner: "remove this"); the QR cards stay in Store settings → 🔳 QR codes. Tests: `storepick.js`, `phonelock.js`. The account
  recovery QR (forgotten password) stays in the store app; the Demo app shows a marked DEMO sample (`demoRecoveryQr`, nothing saved).
  Not checked with a real camera. Tests: `pinrecqr.js`, `storepick.js`, `scripts/offline-edition/phonedemo.js`.
- **QR cards look like the staff ID card, downloadable and ready to print (owner, 2026-12-22: "Not working", "I'm expecting this",
  "make sure it's downloadable ready to print"):** the recovery QR, the owner QR and the Demo QR (`qrShowOnce`) use the same tech ID card
  as staff cards (`idCardHtml` with `o.brand/tag/role/note`; 85.6 × 54 mm, fitted to the screen by `kidFit`). The old bare scalable QR had no
  size and showed as an empty white box in the phone app. 💾 Save / 🖨 Print (`cardSave`/`cardPrint`): in the phone app through
  `KelsonFile` (APK 47+, Demo 4+, Admin 4+; `KelsonFile.java`: `save` writes the ID-size print page to Downloads, `print` opens Android's
  print screen at ID size, where "Save as PDF" works too; nothing is sent); in a browser, a file download and the print window. Older
  apps show the screenshot note. **💾 Save as photo (JPEG)** (owner, 2026-12-22: "make it jpeg photo file"): `cardJpeg` draws the same card on a
  canvas at print size (1011 × 638 px = 85.6 × 54 mm at 300 dpi; the QR from qrcode-generator's modules, checked to scan); `cardSaveJpg` saves it to
  the Gallery, Pictures/KELSON (`KelsonFile.saveBase64`, APK 49+, Demo 6+, Admin 6+) or downloads the .jpg in a browser; APK 47–48 asks to update.
  Print still prints the ID-size page. Tests: `pinrecqr.js`, `scripts/offline-edition/phoneaccount.js`.
- **💬 Talk to KELSON support + ⭐ saved replies + 10 answers (owner, 2026-12-22):** chat ＋ → "Talk to KELSON support" (`supStart`, signed-in
  phones; `kw-sup-on`, a bar with End and a privacy note): messages go to `reports/<uid>` as `kind: "support"` (`zScrub`: names, emails,
  links, long numbers out; never to the helper), the reply shows as "💬 KELSON support: …". Super Admin terminal → **💬 Support chats**: one
  thread per account (device label + KELSON ID), ✨ Gemma 4 drafts from the thread and the saved replies (`SUP_SYS`: never asks for
  passwords/PINs, names no AI), a reply answers every waiting message (`replyOn`); optional "Gemma 4 replies by itself" after 2 minutes
  (`kw-admin-supauto`, off by default, Gemma 4 on this computer only, fresh messages left alone). **⭐ Saved replies (FAQ)** (`admin/replies`,
  Super Admin only): add / Edit / Remove, ✨ Gemma 4 draft, 8 starter replies, one-tap use in a chat, "Teach all stores' chat" → `network/answers`.
  **Shared answer memory takes up to 10 answers per question** (`alts`, ✨ Fill 2–10 rewrites Answer 1); phones say one of them, never the same
  twice in a row (`kw-netalt:<id>`). **Online shop lock:** open in the MVP and the Demo app, still "Coming soon" in the real store app
  (`SHOP_SOON`). Buyer ↔ store chat per online order: see 🛒 Online orders below. Tests: `supportchat.js`, `msshop.js`, `admin-terminal/supporttest.js`.
- **🛒 Online orders + order chat (owner, 2026-12-22: "a reply, customer can communicate with the POS app"; our own look):** a live shop link
  (short link, `D.live`) shows "✅ Place order" (`placeOrder` → `kw_shop_order`, migration 0015: returns the order id and a random token, only its
  SHA-256 kept); the chat links stay below. The buyer gets "Order #N" with its status and a chat (`openTrack`, polled every 5 s; `kw_shop_track`,
  `kw_shop_buyer_say`: ≤500 chars, ≤60 per order); "📦 My orders" keeps id + token in that browser only (`kw-myorders`). The store's Online shop
  screen has **🛒 Online orders** (`#ordersCard`, `ocLoad` → `kw_shop_inbox`, every 6 s there, 30 s elsewhere, silent toast on a new order):
  ✅ Accept / 📦 Ready / ✔ Done / ✕ Cancel (`kw_shop_status`), the chat with quick replies (`kw_shop_reply`), and 💵 Load into POS (`ocToPos`;
  the sale gets `channel: "online"`, `shopOrder`, and paying marks the order done). The store reaches its orders signed in (owner) or with the shop's
  own key (`sh.pubKey`). Orders and chats go after 30 days; KELSON doesn't check payments. The claude.ai preview can't reach KELSON online, so it
  says to open the app or the web app. Test: `orderchat.js` (needs the gh-pages shop page on :8799).
- **👥 HR icon (owner, 2026-12-25: "add to kelson app HR icon"; later the same day he crossed the Home icon out: it is off Home, the screen stays at `#home-hr` and in the tablet side grid):** Home → **HR** (every kind of store, beside Staff & attendance, which stays; also in the
  tablet side grid) opens Staff & HR (`viewHR`, `home/hr`): Overview (staff in today, on leave, late, leave to approve, missing clock-outs, birthdays, HR tiles),
  Staff (HR details `staff/<id>.hr`: position, department, status, date hired, birthday, mobile, emergency contact; 🔒 Gov IDs: SSS/PhilHealth/Pag-IBIG/TIN or
  NIK/BPJS/NPWP, owner PIN, length check only), Leave (`staff/<id>.leave`: file, owner PIN approves/rejects, yearly balances, rest day left out), Settings
  (`store.hr`: VL/SL credits, rest day, departments; owner PIN), CSVs (Gov IDs only behind the owner PIN). Clock in/out and Hours & pay open the existing
  attendance screens. Nothing goes into the store summary. Editing a staff member now keeps its other fields (HR, leave, fingerprint). Test: `hr.js`.
- **🕒 Real attendance, kitchen style + staff access + HR lock (owner, 2026-12-25: "Clock in / 15 mins coffee break / Break out 60 mins / Break in / Clock out",
  settings in HR; "biometric registration using phone technology … if no biometric use face recognition tensorflow offline … owner or hr can choose … both";
  "Access to employee … locked icons or settings … with checked allowable Access"; "Do it to all branches"; "lock the hr icon"; "use kitchen style like we built in
  fastfood"):** the Attendance icon stays on Home (every kind, every branch: staff are per store) and opens the attendance terminal (`viewAttendance`): full screen
  like the kitchen (`kw-attfull`, ⤡ Menu), big live clock, columns Not in / Working / On break, big buttons Clock in → ☕ Coffee break (`cb`/`cbe`, count and
  minutes from HR) → 🍽️ Break out / Break in (`break`/`back`, minutes from HR) → Clock out, countdown timers that turn red when over, 🔒 Lock screen (`kw-attlock`,
  hold 1.5 s; owner PIN or staff with Screens access). Adding staff, the staff list and Hours & pay are in HR (Hours & pay adds break hours and minutes over
  the allowed breaks; coffee breaks paid unless HR says no). **HR settings:** clock-in / clock-out time, meal break, coffee breaks a day and minutes, coffee paid,
  and "Staff password (PIN) when the face check can't run or doesn't match" (`pinBackup`). **Face only, no fingerprint (owner, 2026-12-25: "remove finger print permanent
  in the attendances and employee access"; "just focus on face recognition"; "tensor flow … FaceNet, ArcFace, or BlazeFace … fast, deterministic identity matching";
  "if not working use password all will set up on hr settings"; "that will work on lock if authorize"):** the fingerprint register / check, the HR "how staff are checked"
  choice, the Access fingerprint row and the APK 51 `KelsonBio.enroll` bridge are gone (old `finger` / `bioPhone` fields stay in staff records, unused; 🗑 Delete the face
  clears them too). Do not bring fingerprint back to attendance or staff access. The face reader (`FAPI`, `fapiLoad`, `faceDesc`): face-api 1.7.15 (vladmandic, MIT) on
  its bundled TensorFlow.js 4.22.0: tiny face finder, 68 face points, a FaceNet-style ResNet → 128 numbers (the same photo always gives the same numbers). Files (~7.8 MB
  once) on gh-pages `ai/face/` (+ LICENSE, NOTICE; site editions read `../ai/face/`, then github.io, then Cloudflare), SHA-256 checked, cache `kw-engine`, then offline.
  Registration (HR → Staff → ➕ Register face, or at the first clock-in after the staff password; consent tick): 3 selfies, each must show a face, match the first
  (≤ `FAPI.t`) and not match another staff member; kept as `staff.face = {d: 3 × 128 numbers, v: "fapi128-1"}`, never the photo (older MobileNet face registrations
  show "Not yet" and must register again). Check: distance to the person's own shots ≤ 0.55 and ≥ 0.06 closer than anyone else's (`faceCheck`; on 159 public face-photo pairs, one photo against one: 0.5 → same person 61/80, other person 0/79; 0.55 → 73/80 and 0/79; ~0.5 s a photo on the test computer), else "Face not recognised"
  and the staff password (`pinWay` in attendance, `staffPass` for access) when HR allows it. **🔑 Access** (owner PIN only): HR, Reports (week/month/year), Branches,
  Store settings, Unlock screens; the person opens them with their face, or their password when HR allows (`accButton`: HR lock, Reports, Branches, `askUnlock` screen
  locks, and the POS opening / POS lock `approveBox` for Unlock screens), 10 minutes. Gov IDs, staff access and QR keys stay owner-only (`ownerGate(fn, true)`). No
  liveness test (a photo of the person can pass): say so, keep the password backup. Tests: `face.js` (made-up face numbers through `window.__kwFaceTest`), `attend.js`.
  **HR is locked:** owner PIN (set one first if none) or HR access; it locks again when you leave HR. Tests: `attend.js`, `face.js`, `hr.js`, `svcbranch.js`. In every edition from site v212; face only from site v216 (gh-pages `ai/face/` added; Cloudflare after this note reached main).
- **👁 Blink check (owner, 2026-12-25: "Add blink check"):** HR Settings → "👁 Blink check (live camera)" (`hrCfg().blink`, on by default). Clock in/out and staff
  access open the front camera live (`blinkCapture`, `#blinkBox`; read on the phone, no video kept): the face's 128 numbers are read before and after, and the
  person must show open eyes, then closed, then open again within 20 s (`blinkWatch`). Eyes are read by **KELSON's own eye reader** (`EYE`, `eyeClosedP`: 24×24 grey
  crop of each eye from face-api's 68 points → 576 → 24 → 1, int8 weights inside the app, ~18 KB), trained on the closed-open-eyes set (M. Mlodawski, ODC-BY 1.0,
  `demo/LICENSES/kelson-eye-reader.txt`) plus open eyes from public face photos; closed above 0.7, open below 0.3 (`BLINK.pc/po`). Held-out photos (380): closed
  171/175 caught, open called closed 1/205 (the face-point eye ratio it replaced: AUC 0.894 vs 0.998). A face that changes after the blink (> 0.5) = "face changed".
  No blink in 20 s, no camera or a refusal → the staff password when HR allows it. A printed photo can't pass; a video of the person blinking on another screen
  still could (say so). Not checked with a real phone camera. Test: `face.js` (made-up frames: blink, still photo, swap, eye reader).
- **Demo branches always complete (owner, 2026-12-25: "Mvp not updated … make sure demo app and mvp and real account always same update"):** the MVP had marked
  today's demo top-up before Travel & Tours existed, so it lacked that branch until the next day. `demoTopUp` now ignores today's mark when a `DEMO_BRANCHES`
  entry is missing, and a branch added today still gets its staff, attendance and bills (`demoExtras`). Every change still goes to the MVP, `app/`, `demo/`,
  `pos/`, `pos-demo/`, `admin/` together (publish_all + the MVP artifact). Test: `demotopup.js` (Travel & Tours taken out, comes back the same day). In every edition from site v217 (and the MVP artifact); the blink check and kit 1.2.5 too.
- **Gemma 4 31B on the Super Admin desktop (owner, 2026-12-25: "use Gemma 4 - 31B to my desktop super admin terminal"):** kit 1.2.5 (`start-windows.ps1`, `start.sh`)
  adds Gemma 4 31B (dense, Q4_0 18.0 GB + vision 0.8 GB, ggml-org/gemma-4-31B-it-GGUF at rev f39d3801…, SHA-256 checked, Apache-2.0). Picked by itself with 48 GB+
  memory; on any computer by Start menu → KELSON → "KELSON with Gemma 4 31B" (Mac/Linux `KELSON_MODEL=31b`), remembered in `model.txt`; "KELSON Gemma 4 - pick by
  memory" (`auto`) goes back. Under 32 GB it warns (very slow or won't start). Memory for answers (context): E2B/E4B 32K at 8 GB+, 64K at 16 GB+ (their cache is
  light); 31B 16K, 32K at 64 GB+; 26B as before. The terminal's Gemma 4 panel names "31B (biggest, thinks best)". Not run on a real computer with 31B here (no
  48 GB machine); the files and checksums were read from huggingface.co. Phones keep E2B: E4B on phones needs a new APK (not buildable here, no signing key).
- **Google's free Gemma 4 in the terminal, phones and the chat; the chat learns (owner, 2026-12-25: "Google's free 31B free on desktop, Google's free
  E4B free on cellphone"; "make sure we can read messy handwriting convert into text"; "chat will have self learn neuro network … it learns while it uses online"):**
  Google hosts only `gemma-4-26b-a4b-it` and `gemma-4-31b-it` for KELSON's key (no E4B / E2B); every list below takes E4B first the day Google offers it.
  **Terminal:** `gfetch` asks Google's 31B first (`googleAsk` → function `kw-admin-gemma`, Super Admins only, 31B then 26B-A4B), switch `kw-admin-g31` in the
  Gemma 4 panel (on by default); busy / over the free limit / offline → this computer's Gemma 4 for 2 minutes. Test: `admin-terminal/g31test.js` (mocked).
  **Messy handwriting:** `kw-read` (v14) reads kinds `text` and `notebook` with 31B first (best on messy writing), a busy 31B hands over to 26B-A4B; the reading
  rules ask for the page's line order and `[?]` for a word it can't read. Receipts, bills and shelves keep the fast order. **Chat online + self-learning:** an unsure
  business question on a signed-in phone app goes first to `kw-chat` (`window.kwChatServer.ask`, shim.js: only the question, names/numbers/links out; Gemma 4 on
  Google; shares the 40-a-day limit), then Wikipedia as before. Every online, team or web answer is kept (`kw-zlearned`, now ≤300) and the chat's own small
  network (`zNetBuild`/`zNetMatch`: hashed word roots + word pairs → softmax over the learned answers, trained on each question and its one-word-missing variants,
  rebuilt in ms) answers NEW wordings offline (≥0.55 sure, 0.2 ahead, a shared rare word). Measured (test, made-up lessons): 3/4 new wordings right, 3/3
  unrelated left alone. On Google's free tier Google may use what is sent; real stores need billing on that key. Not checked on a real phone. Test: `zlearnnet.js`. In every edition from site v219 (and the MVP); functions kw-chat v1, kw-admin-gemma v1, kw-read v14 deployed. "Grow my store" (site v220) is now `growAsk`, see Related answers only.
- **🧠 Shared learning from all stores (owner, 2026-12-25: "i have 1000 stores can we combine there questions to train the neuro network?"; "Build shared learning"):**
  what a store's chat learned online (`kw-zlearned` items with `src` cloud/web) goes up in the store summary as `learned.chat` = [question, answer, lang]
  (≤40; the question already without names, numbers, links and bad words, `sq`; answers with a phone, email or link left out), only with "Help KELSON learn"
  (the server drops `learned` otherwise, migration 0010). Super Admin terminal → **🧠 Shared learning (all stores)** (`slLoad`/`slGroup`/`renderSl`): the same
  question in different words is one group (shared rare words, any order), most stores first; ✨ Improve (Gemma 4), ✓ Approve for all stores → `network/answers`
  with every wording (`qs`, ≤12, `shared` = store count), ✕ Don't use (this computer, `kw-admin-sl-skip`). Phones: `netAnsMatch` matches every wording, and the
  chat's own network (`zNetBuild`) trains on approved shared answers + its own lessons (≤800, epochs capped so a cheap phone stays under ~1 s; rebuilt when
  `network/answers` changes) and now also needs 2+ shared words (a third of the question) before it answers. Nothing reaches other stores without the Super
  Admin's approval. Tests: `sharedlearn.js` (3/3 store wordings, 3/3 new wordings, 3/3 unrelated left alone), `admin-terminal/sharedlearntest.js` (8/8).
  **Online helper fix (owner, 2026-12-25: "make it work now i want smart online"):** the logs showed Google answering 503 (busy) for both Gemma 4 models, so
  `kw-chat` (v2) and `kw-admin-gemma` (v2) now try a busy model once more after 1.5 s, log Google's reason, and after every Gemma 4 model fails use Google's
  Google models on the same free key, **smartest first** (owner, 2026-12-25: "use the smartest first"): Gemini 2.5 Flash (a short think, 768 tokens in the chat, 1024 in the terminal), Gemma 4 31B, Gemma 4 26B-A4B, then Gemini Flash-Lite (kw-chat v4, kw-admin-gemma v3; the terminal panel says "Google first, smartest first" and names the model that answered; store screens still name no vendor; messy handwriting in `kw-read` keeps 31B first; site v222). **Photos too (owner, 2026-12-25: "smartest first lets do it"):** `kw-read` v15 reads shelves (`shelf`) and handwriting (`text`, `notebook`) with Gemini Flash first (a short think), then Gemma 4 31B, 26B-A4B, then Flash-Lite; receipts and bills keep the fast Gemma 4 order with Flash and Flash-Lite as backups. Its reading rules now include store shelves (before, a shelf part could be answered "not a receipt, bill or page" = empty). Not tested on a real photo through the server yet. `.github/workflows/aicheck.yml` (run by hand) asks `kw-chat`
  for a status check: one fixed "Reply with the word OK." per model, status codes only, at most once a minute. In every edition from site v221 (and the MVP).
- **📸 Shelf photos: take or upload, results at once (owner, 2026-12-25: "The agreement must be in the settings"; "Just make it take photo or upload and get results"; "it's not working"):**
  the Shelf photos screen (`viewShelfSubmit`, `home/shelf`) opens with `#shelfGo`: 📷 Take photo / Upload → the Shelf Scan reader (`shelfRead`) and its results
  (products, counts, Save). The old "Check my shelf (offline)" card shows only when it can work (shelf pack or KELSON AI). No consent checkbox on the screen:
  the agreement is Settings' "Help KELSON learn" (`aiPhotos`), kept until the owner turns it off there (the law lets an owner withdraw consent, so it can't be
  locked on); `#shelfAgree` shows it, and Send with it off opens Settings. With no KELSON AI on the phone and no online reader (e.g. the Demo app, which sends
  nothing) Shelf Scan always tries the offline ⚡ quick check, and says the Demo app reads offline only. In the phone apps (their `assets` is only a local stand-in in shim.js) and whenever "Help KELSON learn" is off, "Choose photos and send" opens the phone's gallery / file picker and reads the photo on the spot, never Settings (owner, 2026-12-25: "still directing to settings"; "go to phone gallery upload photo"; v227); before that it (owner's video, 2026-12-25: "It's supposed to upload photo and it
  will read the shelf and learn what products there and make text"); `#shelfAgreeOn` turns on the same Settings switch from the screen; Shelf Scan results have
  📋 Copy as text and a Shelf · Products table (`shelfRows`: boxes grouped top to bottom by height, owner's table 2026-12-25; `shelfText` = only the owner's sample format, 2026-12-25: "Shelf · Products", then one product a line with its estimated pieces ("Argentina Corned Beef  10 pcs"), shelf by shelf, and "Estimated total: ~N pcs" last; the product list with Save stays under the table on screen). **One online read (owner, 2026-12-25: "Super duper slow", 6 parts):** online Shelf Scan sends the whole photo (~1600 px) in ONE read with `shelfPromptAll` (≤80 of the store's products; every brand and flavour, `count` of packs incl. stacked, `box_2d`); the phone's own KELSON AI still reads in parts (test `shelfonline.js`, v228). **Google retired Gemini 2.5 Flash / Flash-Lite for new keys** (404, logs 2026-12-25), so Flash never answered and shelves fell to Gemma 4 26B (35–92 s a part): `kw-read` v16 (and kw-chat, kw-admin-gemma) pick the newest `gemini-N-flash` / `-flash-lite` the key lists (`gemini()`, 6 h; Gemini 3+ `thinkingLevel: low`, a 400 retries without it). A reader's list number counts only when its printed name shares a word with that product (every can had become "CDO Karne Norte"); the count box no longer squeezes the names to one letter a line (v229). Test: `shelfgo.js`. In every edition from site v223 (and the MVP); the send/read, the shelf table and the text from v224; one product per line with estimated totals from v225; pieces per product from v226.
- **Lag fix 2 (owner, 2026-12-25: "Fix chat lag … Fix app lag … 10x effort"):** measured on the demo store at 4× slower CPU: the daily chat self-test froze the chat
  55–70 s on its first open of the day → now runs in idle slices (≤12 ms, same results); first chat answer 523 → 184 ms; opening the app 1,154 → 993 ms of long tasks;
  a POS product tap 334 → 162 ms over 5 taps (POS tiles reused when unchanged); chat matcher caches, number/date formatters cached, device store keeps a folder index,
  the library photo index kept; the helper badge pulse is off on phones. Not measured on a real phone.
- **🧳 Travel & tours, special icon switches, QR / barcode maker (owner, 2026-12-25: "add travel and tour branch … built for travel agencies"; "all branch icons
  and settings built per branch use"; "have qr code generator and barcode generator icon"):** new kind `svc-travel` (sign-up, + Branch, Edit store, Accounts):
  services kit `SAMPLE_MENU.travel` (made-up packages, fees, visa help, add-ons; no airline or hotel names), agent commission 10% (`incPct`), Home **Bookings**
  (`viewBookings`, `home/bookings`, `bookingDialog`; `store.bookings` ≤200: package, travel date, pax, total, collected, first name only, never passport/ID/flight
  numbers; Inquiry → Booked → Fully paid → Trip done / Cancelled; 💵 Collect deposit (`store.travel.dep`, default 30%) then the balance in the POS; the icon badge =
  trips in 14 days), **Tour packages**, **Agent commissions**. Demo branch 6: **Travel & Tours** (PIN 6802, 0–2 paid bookings a day, 3 sample bookings).
  Store settings → **Special icons for this store** (`specialIconsCard`, `SPECIAL`): this kind's special icons with a switch each (`store.tileOff`, all on by
  default, nothing deleted) plus its own settings (travel deposit %, hardware Stock helper). **QR maker / Barcode maker** on every Home (`viewCodes`, `home/qrmake`,
  `home/barmake`): QR (text, link, Wi-Fi; qrcode-generator), EAN-13 (check digit added) or Code 128 (`barModules`, drawn by KELSON), 💾 Save picture (PNG; Gallery in
  the phone app); a product without a barcode gets a store code `2…` (in-store EAN-13 range) saved only on tap. Codes read back with ZXing in the test.
  Tour: "Special icons by branch" updated, new "QR maker and Barcode maker" and "Travel and tours" slides. Test: `travelcodes.js` (copy zxing-library 0.21.3 min.js
  to the harness as `zxing-test.js`); `demostore.js`, `storepick.js`, `demotopup.js` expect 6 demo branches. In every edition from site v211.
- **🔧 Job orders + special icons by branch (owner, 2026-12-25: "build special icon for motorcycle shop and automotive car shop and more"; "show all to kelson app
  tour special icons of branches because i cannot remember all"):** motorcycle parts (`shop-moto`) and car / auto supply (`shop-auto`) Home gets **Job orders**
  (`viewJobs`, `home/jobs`, `jobDialog`): vehicle, plate (optional), first name only (optional), work, labour, parts from stock; Waiting → Working → Done →
  💵 Charge in POS (parts + a "Labor: …" custom line; stock goes down with the sale; blocked when a part is short). Kept in `store.jobs` (store profile,
  owner only, ≤150). Every `shop-*` store also gets **Count my stock**; Take out stock and Stock helper stay hardware only. Hardware Home shows Stock value and
  Taken out today under the sales card (`.hw-kpis`). The demo Motorcycle Parts branch has 3 sample jobs (`demoJobs`). **HR** on Home is official (real staff,
  leave, attendance, `home/hr`; was "HR design (sample)", the design stays at `#home-sample-hr`). The App Tour's "★ Your business" chapter has "Special icons by
  branch" (store tour: new recordings inside the page, the artifact is at its 512-file limit; Super Admin copy: gh-pages `admin/tour/a/`). Test: `hwtools.js`. In every edition from site v210.
- **📦 Inventory, official (owner, 2026-12-25: "make it official"; "dont hurt the existing data … make sure it will work on stocks data"):** Home's
  **Inventory** (was "Inventory (sample)"; the design sample stays at `#home-sample-inv`) opens `viewInventory` (`home/inventory`): the Inventory design on the
  store's own products, moves and sales, read only. Dashboard (stock value = qty × cost, SKUs, low stock, today's movements, low-stock line, 7-day in/out),
  Items (search, category, low only; item card with its movement history), Movements, Reports (value by category, fast movers 30 d, dead stock 60 d, low
  list, CSVs). Receive → Stock-in, Release → Take out stock, Count → Count my stock (they add new moves; back returns to Inventory). Menu dishes and
  services have no stock and are left out (food: ingredients; barber/salon: supplies).
- **📈 Demo data every day, all branches (owner, 2026-12-25: "moving sales per day 3 months past data and daily data until march 2027 all branches";
  "make all branches full complete data"; "show me motorcycle branch complete data also"):** a 5th demo branch, **Motorcycle Parts** (PIN 5791, `shop-moto`,
  `MOTO_SKUS`), added to older demos by itself. `demoTopUp` (main store, once a day per device, after the app is ready) fills each missing day up to today,
  until 31 March 2027, in the main store and every demo branch: sales (weekend / payday / lunch peaks), Monday deliveries with a purchase expense, credit
  sales and payday payments (sari-sari and burger, 5 made-up customers), food / coffee / barber / salon supplies (`DEMO_SUP`) used daily ("Taken out · Used
  in the kitchen / shop") and restocked weekly, and (`demoExtras`, from 3 months back) staff with daily clock in / out, weekly pay, rent, power, water,
  internet and fares. Never in the future. Marks in `store.demoTop`; all records `demo: true` and removed by Remove demo data (now also expenses,
  customers, payments, staff, attendance). Real records are never touched. Test: `demotopup.js` (`demostore.js`, `storepick.js` now expect 5 branches). In every edition from site v209.
- **🔩 Hardware stock tools (owner, 2026-12-25: "build it icon for hardware only"; "dont hurt the existing data"):** + Branch quick picks add 🔩 Hardware store,
  🏍️ Motorcycle parts and 🚗 Car / auto supply (and the type list has them). Only a `shop-hardware` store's Home (existing design) adds **Count my stock**
  (`viewHwCount`: a category, one item at a time with − / + or a typed number, ✓ same / N missing / N extra, scan to jump; Save writes `correction` moves,
  reason "Count my stock"), **Take out stock** (`viewHwMove("out")`: job site / contractor / other branch / own use, name, ref; more than in stock is
  blocked; `released` moves, "Taken out" in the stock history, not a sale) and **Stock helper** (`viewHwHelp`: switches Add / Take out / Count, saved as
  `store.hwHelp`; Sell and money always off; "Turn this phone into the stock helper" = `kw-hwhelper`, the phone stays on its stock screens (`go` and
  `render`), leaving needs the owner PIN or a manager when set; its Add stock = `stock_in` moves without cost). Only new moves are added; nothing old is
  edited or deleted. Test: `hwtools.js`.
- **🧪 Sample icons: Inventory + HR design (owner, 2026-12-25: "sample icons goes here … when click this will show"):** after Store settings, Home shows
  **Inventory (sample)** and **HR design (sample)** (`sampleTiles`); each opens `viewSample` (`home/sample-inv`, `home/sample-hr`): the design preview inside the app
  (a sandboxed srcdoc frame from the embedded `#kwSampleInv` / `#kwSampleHr`, made-up data). Only the screen shows: its own KELSON header, menus and bottom bar
  are hidden and there is no note above it (owner crossed them out, 2026-12-25); the icon names say "(sample)". Its ‹ Home goes back. Nothing reads or writes store data. Focus inside that frame doesn't trigger the view-only shield.
  The previews' source is the two design canvases (HRIS preview, Inventory preview). In every edition from site v207. Test: `samplescreens.js`.
- **Restore as a branch (owner's request, 2026-12-14):** Settings → Backup → Restore on a device that already has its own products
  asks "Keep this phone's store as a branch?": the backup becomes the main store and the device's own store moves, whole, to a new
  branch ("Branch N · old name"); nothing is deleted. Test: `branchmove.js`.
- **📷 Scan in Expenses (owner, 2026-12-24: "Add scanner here"):** Expenses → Add expense → 📷 Scan receipt / bill or From the gallery (`expScan`):
  `readBillPhoto(file, true)` reads on the phone only (KELSON AI on the phone, else the basic reader; never online), then fills the amount, kind and
  name (note) for the owner to check; nothing is saved until Save. Test: `expscan.js`.
- **Free database stays awake (owner's decision, 2026-12-14):** the Supabase project stays on the free plan. Signed-in phones'
  sync keeps it active; using the chat in the phone app also sends one tiny public read at most once a day (`__kwHub.ping` → `rpc/kw_ping`,
  migration 0011: reads no table, returns true; no sign-in, no store data); the Super Admin terminal calls it when it opens and every 6 h; and `.github/workflows/keepalive.yml` calls it every
  3 days (GitHub stops timed jobs after 60 days with no repo changes; re-enable in Actions).
- **POS, menus and the kitchen screen (owner's requests, 2026-12-14):** Sell is now **POS** (universal). Upright phones: a category
  rail that slides up/down (▲▼), a dock that hides (handle or swipe) into full screen (top bar and bottom menu hidden) while Scan and a
  USB/Bluetooth barcode scanner keep working; sideways: ⛶ Full screen / ⤡ Menu. Cancel, order summary with "Anything else?".
  Food stores (Settings or + Branch business type: 🍔 burger/fast food, 🍽️ restaurant/canteen, ☕ coffee shop) get their own look
  (orange / coffee brown), Dine-in/Takeout (`sale.orderType`), "Add menu", menu items made to order (`product.menu`, no stock count),
  and an optional generic sample menu (`SAMPLE_MENU`, no brand names). Each food sale goes to `kitchen/<saleId>` (shared path, item
  names and counts only: no money, no customer) and shows live on the 👨‍🍳 Kitchen screen of the store's other devices (phone, tablet
  or computer signed in to the same store; the phone app syncs every 4 s while it is open): New → Start → Done → Served.
  Tests: `posrail.js`, `menubranch.js`, `kitchen.js`.
- **Self-order kiosk, call-outs and food menus (owner's requests, 2026-12-15):** only food businesses see them (restaurant/canteen,
  fast food, coffee shop, and the new 🧋 milk tea / juice bar `food-drinks`, 🥐 bakery `food-bakery`, 🍢 food stall `food-stall`).
  Settings → Business type: **🧍 Self-order kiosk** (`store.kiosk`). POS → 🧍 → "Turn this device into the kiosk" (signed in; `kw-kiosk`
  keeps it after reloads): customers pick Dine-in/Takeout and food and get a number (K12); the order waits in `kiosk/<id>` (shared path:
  items, counts, prices, total; no payment, optional first name only). The cashier loads it (POS → 🧍 → Load into POS and charge); the paid
  sale goes to the kitchen as K12 and the kiosk order becomes `paid`. "Still ordering?" after 60 s idle, start over 20 s later; staff leave
  by holding 🔒 1.5 s (owner PIN if set). **📣 Call out ready orders** (`store.callOut`, on by default; `callBy` number or first name):
  when the kitchen taps Done, the phone's own voice says "Order K12 for Ana. 2 Burger, 1 Fries. Ready for pick-up!" (🔊 Call again).
  The first name (letters only, ≤2 words) is asked on the kiosk or in the POS, kept only on the kitchen/kiosk copy, never in the sale,
  and erased when served or paid. **🍽️ Food menu per branch:** Branch → 🍽️ Food menu picks a ready menu of real dishes (`MENU_KITS`:
  Filipino canteen, burger, coffee, milk tea, bakery, food stall; no brand names); the branch becomes a food business; dishes with no photo
  show food pictures (`foodEmoji`, the phone's emoji, offline). Tests: `kiosk.js`, `callout.js`, `menufood.js`.
- **Kiosk v2, the self-order flow for restaurants, coffee shops and other food businesses (owner's reference photos, 2026-12-15;
  our own look, no brand names or logos):** start screen = 🍽️ Dine-in / 🛍️ Takeout cards plus (PH) "Senior citizen or PWD? Order at
  the counter so your discount is given" (the ID is checked there); a step bar (1 Dine-in/Takeout ✓, 2 Choose food, 3 Check order, 4 Pay at
  the counter); a picture category rail (▲▼) with ⭐ Favourites first (best sellers) and a favourites banner that turns every 5 s
  (not with reduced motion); item cards with price, + and a count badge; bottom bar ♿ (moves everything lower and bigger), Items, Total,
  Cancel, View my order. Tapping an item opens its screen: quantity, **choices** ("Drink · choose 1 of 2", +₱ extras) and optional
  **add-ons** (`product.opts = [{g, req, c:[{n, a}]}]`, `a` in centavos). The owner types them in the menu item form ("Choices & add-ons":
  `Drink: Iced tea, Soft drink +6` / `Add-ons (optional): Extra rice +20`, `optParse`/`optFormat`); the sample menus come with ready
  ones (`KIT_OPTS`: meals, burgers, fries, coffee, milk tea, shakes). Check order: Back, Clear order, Dine-in/Takeout toggle, each line
  with its choices, ✏️ Edit, −/+, "Anything else?" (drinks, desserts and sides not yet in the order), total, Cancel / Place order.
  The kiosk order line keeps `o` (choices) and `p` (price with extras); the POS loads it as its own line still linked to the product
  (`custom.of` → sale line `productId` + `opt: true`: stock and reports count it) and the kitchen sees "Burger Meal (Soft drink)".
  **🙋 Assist me** writes `kiosk/h…` `{kind:"assist"}` (no order, nothing personal; at most every 30 s); the POS chimes and says "The
  kiosk needs help". Test: `kiosk.js`.
- **Super Admin is not in the store app (owner's decision, 2026-12-15):** it is for the developers and the company owner. No floating
  Super Admin button in the store app, and no "🏪 My store" button inside the Super Admin screens either; the Android phone app never opens
  `#admin` and shows no Super Admin card in Settings. Open it on a computer: the Super Admin terminal (gh-pages `/admin/` → "🛡 Super
  Admin screens") or the app's `#admin-desktop`. The terminal's "🛡 Super Admin (claude.ai)" header button and card (`#mvpAdminBtn`, `#mvpAdminCard`) were **removed** (owner, 2026-12-26: "next update remove this"); earlier note, kept for history: they opened the claude.ai
  KELSON app's `#admin` screens, signed in with the Super Admin's claude.ai account. It is the first, filled button in the header (owner, 2026-12-23: "priority") and a card under the terminal (`#mvpAdminCard`, Open + Copy link; the right column stays in view; claude.ai refuses to load inside another page, so it opens in its own window); the old link is now "🛡 Screens"
  (on the desktop kit it opens the site's `/app/#admin-desktop`). A kit window compares its page with the site's every 30 min and shows
  "✨ A new terminal version is ready…" (reopen the kit; it fetches the newest page at start). **Fast update (owner, 2026-12-26: "make it fast update"):** now every 20 seconds (owner, 2026-12-26: "auto update on seconds without closing the terminal") and when the window comes back; ⟳ (top right) takes the newest page at once unless a GS1 run is going; when idle (no GS1 run, nothing typed, 60 s untouched) it moves to the new version by itself (kit: writes the site page in; /admin/: reloads with `?t=`), else the banner. **Update loop fixed (owner's video, 2026-12-26: "Updated to the newest terminal version" again and again, Overview and Accounts empty, SKU Universe reset during a GS1 run):** the kit writes the new page in place (`document.write`), and the old page's timers kept running beside it; each old copy still saw the site as newer and wrote it in again every 20 s, piling up (test: 4 writes in 47 s). Now the kit page stops every older timer when it starts and before it writes a new version in (`__kwTermGen`), so it is written once; a fixed page written in by an older one also ends that loop. Test: `admin-terminal/updatetest.js`. **A refresh takes the newest version at once (owner, 2026-12-27: "fast update when i refresh"):** 1.2 s after the page loads it checks the site (`?t=`, no cache) and moves to a newer version even while busy (a refresh is the Super Admin asking for it); a check asked while one runs is queued, not dropped. Test: 9/9, refresh → newest in ~60 ms on the test computer. **Stores & areas says when demo stores are hidden** (owner's screenshot, 2026-12-27: 2 stores, 0 shelf photos: 🙈 Hide demo was on): `#saDemoNote` + 👁 Show / 🙈 Hide. **Lag and jumping fixed (owner, 2026-12-26: "super admin terminal lagging"; "moving on its own"):** the 3-s store chat check reads only `reports/<store>` docs changed since the last check (`REP_Q`, `repMerge`; the 60-s full load still catches deletions), never `reports/<store>/shelf/unknown`; `put()` leaves a panel alone when its content is the same and keeps the page's and the panel's scroll; the answer history is redrawn only when the questions change; an update by itself keeps the place on the page and says "✨ Updated to the newest terminal version". Measured on a mocked busy hub (60 stores, 1,500 questions, 3,000 history items, 4× slower CPU, 70 s idle): downloads 9.5 MB → 0.76 MB (with stores' shelf pictures 718 MB → 0.76 MB), panel rebuilds 16 → 0, long tasks 0/51 → 2.
- **📷 Shelf Scan (owner's request, 2026-12-15): the scanner's priority; Text Scan (notebooks) is last, "still being improved".**
  Scanner → Shelf Scan (first tile, `viewShelfScan`, `home/shelfscan`). **Taught on a real shelf (2026-12-15):** asked for a numbered
  product list on big parts, Gemma 4 E2B copied the list (1, 2, 3… in order, 1 facing each) and its answers were cut off, so that way is not
  used on phones. Phones (`shelfReadPhone`): each shelf row (picked by the owner) is cut into strips about one can wide (`shelfStrips`);
  look 1, Gemma 4 writes the brand as printed (`SS_READ`, no list to copy); the phone matches the word to every brand the store and the SKU
  universe know (`ssCands`/`ssClose`: inside a name, or one or two letters off); look 2, it picks among only those ≤5 brands or "none"
  (`ssPick`); strips next to a confirmed brand are asked "same brand or none?" (2 rounds). Adjacent strips merge into one lime box; a brand
  with several products asks the owner "which one?" (`ss-pick`); names no list knows are dashed amber "new?" (GS1 lookup, Add). Counts are
  from the photo's size (stack height ÷ can height) and marked as an estimate. Before/after on a real shelf photo (36 strips checked by a
  person): old way 0 usable; taught 27 right, 4 wrong brand, 2 brands named where there were none; ~230 s and ~120 short questions on a
  4-core computer (a phone is slower: a few minutes). Not checked on a real phone yet. The online reader (no KELSON AI on the phone) keeps the
  parts + numbered list (`shelfPrompt`). Saved as `correction` moves only when the owner taps Save. Tests: `shelfscan.js` (fake answers),
  `shelfreal.js` (real Gemma 4 on 127.0.0.1:8080 + `SHELF_PHOTO`, kept outside the repo).
- **SKU universe, checked by people (owner's request, 2026-12-15):** one product list for every store, `network/skus` (`{v, items:[{id,
  brand, name, variant, size, cat, code, alias, ok, checkedBy}]}`), kept offline on phones. The Super Admin edits it in Admin → AI data →
  "SKU universe" (`viewSkus`): a public starter list (`SKU_STARTER`, all "to check"), inline spelling edits and "✓ Correct", "Spelling?"
  hints (a word one letter off a more common word), look-alikes to merge, and store owners' name fixes to approve (with the spelling
  corrected first) or not use. Stores send fixes only with "Help KELSON learn" (`learned.sku` = [read name, fixed name, barcode]; product
  names only, never numbers, emails or links). Shelf Scan hands KELSON AI the store's products plus universe products, matches misspelled
  reads (`skuFind`), shows counts as "~N" with a note that they are **only an estimate** for the owner to count and correct, and ✏️ fixes a
  name (renames the store's product on Save). Tests: `skuuniverse.js`, `shelfscan.js`.
- **SKU universe of every product + offline shelf life (owner, 2026-12-24: "build sku universe using philippine gs1 add to super admin sync to kelson
  app and desktop and terminal"; "store phones can read offline … add offline expiration date every sku"; "all gs1 and non gs1 product"; "if kelson users
  add details add stock add photo super admin will get a copy too"; "hands off on the scanner"):** `scripts/open-products/build_skus.py` →
  `demo/gs1/ph-skus.json` (6,606: every product sold in the PH in our Open Food Facts copy with a right GS1 check digit, local 480 and imported, plus
  common products with no barcode, `NON_GS1`; each with a category and a TYPICAL shelf life in days for its kind). It ships with every edition
  (`build.py` → `app/gs1/`, also the MVP artifact's `gs1/`) and stays on the phone (`skuBaseLoad`, Cache Storage; raise `SKU_BASE_V` on each rebuild).
  The Super Admin's edits (`network/skus`: items + `hide`) sit on top (`skuUniverse`; a checked base row becomes their own synced item). Super Admin →
  SKU universe: 📦 PH GS1 rows, GS1 check digit + country (`gs1Check`), shelf life (`lifeParse`: 18m, 90d, 2y), filter (GS1 / no barcode / to check /
  checked), 📋 Paste a list, 📥 Products the stores added (from store summaries `items`: name, barcode, size, category, stock, pack picture `ph`: the
  photo link or a 64 px copy, `makeSumThumbs`; only with "Help KELSON learn", `shareFilter`). Track expiry shows the product's usual shelf life and
  "📅 Use the estimate" (fills the date; the printed date is the real one; nothing saved without the owner). Shelf Scan's `skuAll`/`skuFind` are
  unchanged. Data © Open Food Facts contributors (ODbL). Test: `skugs1.js` (copy `demo/gs1` to the harness as `gs1/`).
  **Grows by itself, with pictures (owner, 2026-12-25: "sku universe everytime we see new product in other stores get photo also from internet ... help shelf
  reading"):** when the Super Admin opens SKU universe, new products from stores' summaries (only with "Help KELSON learn") go in as "to check" by themselves
  (switch 🔄 on that computer, `kw-admin-skuauto`, on by default; ✕ Don't-use ones stay out), and those with no pack picture get one from the open product
  databases (`offFind`: Open Food Facts / Beauty / Products Facts by GS1 code, else name ≥ 0.6) as a link `ph` + `phSrc`, plus a photo fingerprint (`ems`, numbers
  only) when the photo reader loads; 🖼 Photos from the internet does the rest by hand, 40 at a time. Online Shelf Scan's one read now names the checked SKU
  universe products and ones with a picture/fingerprint too (≤160 with the store's own). Pictures are the databases' (their licences); nothing reaches stores
  unchecked except as "to check" names. Not run against the real databases here (their hosts are reachable only from the phone/admin browser).
  **POS look, pack photos for all GS1, shelf help (owner, 2026-12-25: "Sku universe make it looks like pos"; "without scanner and add details and add photo of all
  gs1"; "Our ai will get image of the gs1 and help read the shelf fast"):** All products opens as tiles (`#skuPos`: category rail on the left with counts,
  big photo tiles with ✓ Checked / 👀 To check, GS1, size, barcode + country, shelf life; no scanner; "☰ List" = the old list, kept in `kw-admin-skuview`). A tap
  opens the product's details (`skuDetails`: the same editor + 📷 Add photo (240 px, with its fingerprint), 🖼 Find photo online, Remove photo). The base list
  now carries 4,635 pack photos (3,242 from our Open Food Facts copy + 1,393 looked up by barcode, 2026-12-25) (`build_skus.py` item[6] = path under images.openfoodfacts.org, CC BY-SA; `SKU_BASE_V` 1798240000). "🖼 Photos +
  fingerprints for all GS1" (`gs1PhotosAll`, ~1 barcode a second, saved every 40, stoppable) looks up the rest by barcode and makes each photo's fingerprint;
  they are kept apart in `network/gs1ph-<0..39>` (`gs1phLoad`), and every phone's offline ⚡ shelf check compares with them (`shelfCatalog`). The online shelf
  read names only checked / store-added universe products. Not run against the real databases or a real shelf here.
  **Shelf read fixes (owner's shelf, 2026-12-25: "Compare what you read"; 186 s, a whole tuna shelf missed, Maggi named but not there, names one letter a line):**
  `kw-read` v17 races the smart kinds (shelf, text, notebook): Flash at 0 s, Flash-Lite at 6 s (or when Flash fails), Gemma 4 at 15 s; first good answer
  wins (logs: gemini-3.8-flash 503 busy, Flash-Lite 44-69 s, Gemma 4 503s one after another). Flash-Lite may write 3000 tokens for them. `shelfPromptAll`
  goes shelf by shelf, every group left to right, a list number only when the printed brand matches, `shelf` per entry. shim.js keeps the whole entries of a
  list cut off at the token limit. The count rows use inline flex styles (a global input width squeezed the name).
  **Picture with counts + shelf tag prices (owner's sample picture, 2026-12-25: 36 numbered groups "N ~count", yellow ESTIMATE ONLY banner, list below;
  "Get the details you see"):** Shelf Scan results → "🖼 Picture with counts" (`shelfPicture`, canvas on the phone, JPEG, 💾 Save picture: Gallery in the
  phone app, else a download; nothing sent). One numbered box per group, shelf by shelf, each with its own count (`it.bc`; an edited count is spread over its
  boxes); on-screen boxes show "N ~count". The read also asks for the shelf tag price (`price`); the row shows "🏷 Price on the tag" and the app's price when
  they differ. Test: `shelfgo.js`.
  **Tier | Category table (owner's example from another reader, 2026-12-25: Top / Upper-mid / Lower-mid / Bottom rack, category, brands, pcs, TOTAL):** the read
  asks for each group's `category`; the screen table is Tier | Category | Products | pcs, shelf by shelf (`shelfTier`), then the estimated total; shelf rows
  split counts by each box's own count. The 📋 text copy keeps the owner's earlier sample format. Test: `shelfonline.js`.
  **Read on the phone first, smart AI only when unsure (owner, 2026-12-25: "Get the photos get the names of sku … make it 100% complete photo then let's try to
  read it first then if cannot use smart ai"):** with an online reader available, Shelf Scan first runs KELSON's photo reader on the phone (`shelfReadPhoto`:
  the store's photos, confirmed views, SKU universe fingerprints and the GS1 pack photos' fingerprints, ≤30 s); 3+ groups at ≥0.85 → its result shows (nothing
  sent) with "🧠 Read with the smart AI (online)" (`#ssSmart`); else the smart AI reads as before. **Now both, in order (owner, 2026-12-26: "let try sku universe 1st then smart ai"):** step 1 (SKU universe on the phone) is kept as `shelfScan.first`, then step 2 the smart AI always reads too; the result screen has `#ssStep1` / `#ssStep2` (count + seconds each) to switch between the two lists; the smart AI not answering keeps step 1. **Online off for now; unknown packs to the terminal (owner, 2026-12-26: "For now let's don't use smart ai online"; "use offline gemma4 to show object that it cannot read and send it to super admin KELSON terminal; then human intervention … name the product etc and auto finger print"):** Shelf Scan reads only with KELSON's photo reader on the phone (the online read stays built, `window.__kwShelfOnline = true` turns it on; tests). `shelfUnknown`: each row's parts the reader left unnamed that look like a pack (grey spread ≥ 22, so plain shelf/wall is skipped; ≤12, ~200 px) show as "❓ Not recognised yet" tiles + orange boxes; KELSON AI on the phone (Gemma 4, offline) writes a brand hint for up to 8 (`shelfUnkHints`); ✕ drops one; with "Help KELSON learn" `#ssUnkSend` puts the pack pictures (never the shelf photo) in `reports/<store>/shelf/unknown` (≤40). "🧠 Read it all with KELSON AI on the phone (offline, slow)" (`#ssSmart`) keeps the old whole-shelf Gemma 4 read. Terminal SKU Universe: rail **❓ From stores** (tile per pack: hint, USER label + KELSON ID; ✕ Not a product) and **🆕 Added**; header **➕ New product** and **📤 Upload photos** (several at once, each named from its file name, editable). `gsNewDlg`/`gsNewSave`: a GS1 code in the list → photo + fingerprint on that product (`network/gs1ph-*`); a name already in the SKU universe → one more fingerprint view (≤5); else a new checked `network/skus` item (160 px photo + fingerprint), which phones' `shelfCatalog` already reads offline. Report loaders read only `reports/<store>` (2 parts). Tests: `shelfunknown.js`, `admin-terminal/gs1test.js` (27/27). **🔎 Shelf check in the terminal (owner, 2026-12-26: "can tensor flow or gemma 4 offline show me what it cannot read with a box, if yes we don't need claude ai"; "claude ai will scan the photo inside the super admin terminal only … list clickable … editable"):** SKU Universe header → 🔎 Shelf check (`gsClaudeDlg`). Open a shelf photo + the number of shelf rows: **KELSON checks it first, offline in that browser** (`gsKelsonCheck`, owner's sample 2026-12-26: one lime box per group with a black tag "N ~count"; "when I click #1 it will show the photo of the sku then I'll edit it add photo … this method for no Claude ai"): shelf row edges moved to the plainest band nearby; per row the pack width from how the picture repeats, the row cut where one pack-wide piece's colours (top / middle / bottom, 18 hues + 6 greys) stop matching the next (peaks ≥ 0.05 above the valleys, a piece wider than 4 packs again at its clearest edge ≥ 0.02); each box tightened from the shelf up to the first plain band ≥ 7% of the row; count = packs across × packs high from the repeats; each box's pack pictures (3) are compared with every fingerprint the terminal has (≥ 0.80 and 0.03 ahead, 2 agree or one ≥ 0.85) → ✓ named (teal), else lime to name. Nothing sent. **A tap on a box (or its row) opens its card** (`gsNewDlg`) with one pack cut from the photo as its picture: type the name, or 📷/🖼 your own photo, Save = fingerprint, the box turns ✓. Boxes: drag to move, corner to resize, ➕ Draw a box, 🗑 Remove box. Owner's shelf photo (4 rows, test computer): 34 boxes close to his sample's 36 groups (rows 2 and 3 nearly the same cuts; top row and bottles rougher), 17 s; with 6 packs fingerprinted from that photo, 4 named. Not run on the live hub (4,632 GS1 fingerprints). **🧠 Ask Claude too** (optional, Super Admin only, Claude AI switch on, the daily limit): `kw-admin-ai` v3 task `shelf` (one photo) or `packs` (≤10 store pack pictures; "🧠 Name the stores' packs", names kept on that computer `kw-admin-unkname`) returns a JSON product list with boxes; each is matched with the SKU universe (`gsMatch`: words both ways, sizes left out) ✓ read / 👀 no fingerprint / ❓ not in the SKU universe, same clickable list and boxes. Store screens never see or name Claude. Claude not run for real here. Test: `admin-terminal/gs1test.js` (36/36, Claude mocked). GS1 pack photos: `scripts/open-products/find_photos.py`
  looks each barcode without a photo up on Open Food / Beauty / Products Facts (~95 a minute per site), `build_skus.py <photos.json>` adds them (item[6] may be
  `b:`/`p:` + path for the Beauty / Products sites). Products none of them has a photo for (and the no-barcode products) still need a photo by hand
  (SKU universe → 📷 Add photo) or from stores. Fingerprints of the base photos are made in the Super Admin's browser ("🖼 Photos + fingerprints for all GS1").
  **In the Super Admin terminal too (owner, 2026-12-26: "built it inside super admin terminal", "put it here" = right column under Super Admin (claude.ai)):**
  `#gs1Panel` "📦 GS1 pack photos + fingerprints" (`gsStart`): loads `app/gs1/ph-skus.json`, TensorFlow.js (`app/tf/tf.min.js`, SRI checked) and the photo reader
  (`ai/pf4/`, SHA-256 checked) from the site (`../`, then github.io, then Cloudflare), takes each GS1 product's photo from the list or looks the barcode up
  (Open Food → Beauty → Products Facts, ≥650 ms apart), makes the fingerprint with the app's exact steps (same photo → cosine 1.0000 against the app in the test)
  and saves every 40 to `network/gs1ph-<k>` in the hub (`kw_docs`, admin-only writes), which phones sync. Products no site has are skipped for 30 days on that
  computer (`kw-admin-gs1none`). **🗂 Store photos / 📚 Store history (owner, 2026-12-26: "upload this to super admin not claude … marks every store demo at end and have hide button to hide demo"; "a tab it will show all photo … once finish it will not show in the tab it will go to the store name history location"):** SKU Universe rail tabs. 📥 Import a KELSON shelf-photo file (`kind: "kelson-visual"`, made outside the repo from the claude.ai MVP's Visual inventory; real store names and photos never go in the repo or the site) writes each store to the hub `visual/<store>` (name + " (demo)", `demo: true`, location, `from` / `to`, each photo's products, a 240 px picture) and each photo to `visualph/<photo>` (1200 px); both Super Admin only, synced to every terminal. A tap opens 🔎 Shelf check with that photo (`gsClaudeDlg(pre)`); "✓ Finished: move to store history" marks it done: it leaves Store photos and shows in Store history under "store name · barangay, city". 🙈 Hide demo (`kw-admin-hidedemo`, this computer) hides demo stores in both tabs. Test: gs1test. **🛡 Super Admin inside the terminal + KELSON data copy (owner, 2026-12-26: "put it to super admin terminal"; "dont use claude link copy all data"; "for now we need just product and sku", store income only once a store applies for credit):** header button `#saBtn` opens **Stores & areas** right in the terminal (`#saOv`, `saLoad`/`saRender`/`saStore`; owner: "no direct to the data!!!!!!": the site app's store set-up screen and "Switch to phone view" no longer show; ↗ Old screens opens them in their own window): stores from the hub (`stores/*`: demo/sample ones, and real ones only with "Help KELSON learn") merged with the surveyed stores' shelf photos (`visual/*`), real name then (demo); one click = that store's summary, shelf photos with numbered boxes (tap → Shelf check), products inside the store and categories; sales money only on a real store with a credit application (not withdrawn) that shares sales (`#saSales`: today, 7 and 30 days, a bar per day; owner: "unlock sales data once we have lending application"). Areas: Luzon / Visayas / Mindanao → region → city → barangay (`saArea`, `PH_PLACE` province/city → region), each with best sellers (units sold 30 days), fast-moving FMCG by category, and invisible commerce (stores carrying each product, brands' share of shelf facings). **📤 Photo export (owner, 2026-12-26: "Build photo export"):** the MVP's Visual inventory has `#visExportBtn` (`visExport`/`visShrink`): every real shelf photo (their `/_blob/` pictures open only inside claude.ai) at 1200 px + a 400 px picture with its products and boxes, as `KELSON-shelf-photos-part-NN-of-M.json` (kind `kelson-visual`, ~25 photos a file, a store never split, `order` kept) for the terminal's 📥 Import a KELSON file; nothing is sent anywhere. Test: `visexport.js`. **📍 Needs update (owner, 2026-12-27: "an area where all shelf need to update add store name location region city where luzon visayas or mindanao once done remove it and remove redundant"):** SKU Universe rail tab `__upd` (`visNeed`/`visNeedShow`): every store album missing its name, barangay, city or region (`visMissing`), with a form (`visPlaceForm`: name, barangay, city, region = Auto from the city or a pick, live Luzon / Visayas / Mindanao label); saved → it leaves the list. Finished photos whose products repeat an older finished photo (≥0.8 of the same names, `visRedundant`) get "🧹 Remove N repeated (keep the newest)": `p.redundant` hides them from Store photos / history (nothing deleted). Shelf check shows the store bar (`#gsClPlace`, ✏️ Edit store); a photo opened with no store asks "Which store is this shelf in?" and saves it to 🗂 Store photos. Stores from the MVP are named "store name (Demo)" (owner, 2026-12-27; `visDemoName`, the MVP's export too). Tests: gs1test (45/45), visexport. The MVP's Super Admin section buttons hide Rules, MVP test and Settings (`ADMIN_HIDDEN`, owner crossed them out; pages kept). 📥 Import a KELSON file also takes `kind: "kelson-hub-copy"` (`hubCopyImport`, made outside the repo from the claude.ai MVP's database): docs written to the hub at the same paths, only tops admin/network/library/visual/visualph/stores; a hub doc changed since an earlier copy is left alone; only sample/demo stores, marked (demo), with products and SKUs only (no costs, prices, sales, payments, credit, customers); shelf photos keep ✓ Finished. **Arrange by (owner, 2026-12-26):** buttons beside ✕ Close (`#gs1Sort`, tap again = back to all): 🔥 Fast moving · no fingerprint (only SKUs without a fingerprint, best sellers first: units sold in 30 days `s30` from the stores' summaries, matched by barcode, else by name; only stores with "Help KELSON learn" send items; demo stores left out; `gsSalesLoad`, cached 10 min), 🏢 Company / SKU (grouped by the list's brand, else the name's first word, `gsCo`; no company list exists, so "555" and its maker are not joined), 🧩 SKU without fingerprint (A to Z). Start / Stop, continues where it stopped. The pack pictures show in the panel (`gsPics`, newest 24, ✓ fingerprint or ⚠ why not; owner 2026-12-26: "i cannot see the picture"); 10+ unreadable photos with no fingerprint stop the run with a plain reason. Every GS1 product shows as a tile like the SKU universe's POS look (`gsCatalog`: category rail with counts, search, photo, ✓ Fingerprint / 👀 No fingerprint / 📷 No photo, GS1, size · barcode · country · shelf life, category; 60 at a time, Show more; owner 2026-12-26: "it supose to be look like this with photo per product using gs1"). The tiles open full screen from the header's **📦 SKU Universe** button (`#skuOv`, also "Open SKU Universe (full screen)" in the panel; Start / Stop and the status inside; ✕ or Esc closes; owner 2026-12-26: "make it full screen put it on SKU UNIVERSE button"). While a run works, a strip at the top shows each photo being fingerprinted, newest first, sliding in, with a progress bar (`#skuOvLive`; owner 2026-12-26: "where is the moving photos that uploading"), with 🙈 Hide / 👁 Show (`kw-admin-skulive`, this computer; owner: "just add hide button"). **Edit section + 📷 No photo (owner, 2026-12-26: "make an edit section each product i have an icon with no photo then once i upload new photo remove it"):** the rail's 📷 No photo lists products with no photo anywhere; a tap on any tile opens its edit section (`gsEdit`: photo, name, size, GS1, category, shelf life; 📷 Take photo / 🖼 Upload photo; 🗑 Remove my photo for KELSON's own). The photo is shrunk to 240 px (`gsShrink`), fingerprinted here and saved to `network/gs1ph-<k>` as `{ph: data URL, phSrc: "KELSON (own photo)", own: 1, ems}`; the product leaves No photo at once. Only our own or permitted photos: never copy other websites' photos (owner asked, declined 2026-12-26). Test: `admin-terminal/gs1test.js` (G=<gh-pages>, mocked hub and photo sites).
- **🏪 Store shelves in SKU Universe, by company (owner, 2026-12-27: "Get all sku products there and identify, add to super admin sku universe as priority … if with gs1 make it visible priority … if no gs1 add product … then I'll edit it"; "search the company … organize by company sku"; "search what company what products it have and add it to product it's ok if incomplete"):**
  SKU Universe opens on the rail tab 🏪 Store shelves (`__shelf`, `gsShelfShow`): the 239 products read from the surveyed stores' shelf photos (embedded `#kwShelfSkus`: name,
  brand, company, category, times seen, stores, GS1 code; counts only, never store names), grouped by company (most seen first, "Company not sure yet" last), GS1 ones first
  (102, matched by name to `ph-skus.json`: every name word in the GS1 name, size equal when both have one, ≤2 extra words; tap = the GS1 edit section). The 137 without GS1:
  ➕ Add (or ➕ Add all) puts them in `network/skus` "to check" with `co` (company) and `src: "shelf"`; a tap adds and opens the edit card. Under each company "Also from <company>":
  its products in the GS1 list (by brand start, `co.b`) and its well-known product lines not in that list (`co.l`, 245, general knowledge, no codes, added "to check" for the
  owner to fill in code and photo). Companies: 37, from general knowledge plus web checks (CDO Foodsphere, Ligo and Wow Ulam = Century Pacific, Ding Dong = JBC Food,
  Clover/Cheezy = Leslie, Marty's = Liwayway; 2026-12-27 web checks: Angel, Lucky 7, Fresca = Century Pacific; Bread Pan = Oishi; Bioderm = IPI; Tattoos = W.L. Foods; Sisters = Mega Soft; Modess = Kenvue); 29 shelf products have no company yet. **Every product of those companies (owner, 2026-12-27: "add all existing products of the company that show in the sari sari store"):** `co.l` now holds 990 product lines in 41 companies (Century Pacific and P&G from the owner's own full portfolio lists, the rest general knowledge); opening Store shelves adds every shelf product without GS1 and every line not yet there to `network/skus` by itself ("to check", with `co`), once per list version on that computer (`kw-admin-shelfadd` = `v`; "off" in tests), so removed ones don't come back; the companies' "Also from" lists start open. **All companies + barcodes (owner, 2026-12-27: "all"; "can we also add barcode? try search in google"):** `co.l` = 1,924 lines in 44 companies (NutriAsia, Unilever, Century Pacific and P&G from the owner's portfolio lists; Selecta/Magnum/Cornetto/Paddle Pop under "Unilever-RFM Ice Cream (Selecta)"; the rest general knowledge). Google is not reachable from the build container, so barcodes come from Open Food Facts' name search (`search.openfoodfacts.org`, built outside the repo): kept only with a valid check digit, every name word in the database's name (the brand included), a Philippine prefix (480, or Century Pacific's 0748485), the same size when both say one, and one product name per barcode: 332 found → 70 kept (`lc`, `codeSrc: "Open Food Facts (to check)"`, shown "▮▮ code · from Open Food Facts, check it"); the auto-add also fills the code on items added earlier without one (list `v` 8). Company / SKU sort uses these companies, known ones first (`gsCoKnown`). The data are
  built outside the repo from the private data copy. Test: `admin-terminal/gs1test.js` (50/50).
- **🔥 Fast-moving aisles + URC / Nestlé + 10 photos a product (owner, 2026-12-28: "both urc and nestle"; "arrange according to fast moving consumer goods then
  next company product below" with his list; "add upto 10 photo … hold and drag to change position left and right; 1st photo will be seen in the record, other photo
  will be use … for self recognition"):** Store shelves opens with "🔥 Fast-moving consumer goods (sari-sari)" (`#kwShelfSkus` v9 `fm`: his 12 aisles, 367 SKUs, one
  per size or flavour, company from general knowledge, 22 matched to GS1 by name + same size), then the company groups. The FMCG products are added to `network/skus`
  "to check" by the auto-add (`fm` = aisle). URC 122 and Nestlé 125 lines (Hansel and Rebisco moved out of URC). **Photos:** the GS1 edit section (`gsEdit`) and a
  SKU universe product's card (`gsNewDlg` edit, `galSkuLoad`) take up to 10 photos (`galBox`/`galStrip`: Take, Upload several at once, ✕, tap to view; hold (mouse:
  press) and drag to move; ★ photo 1 = the record's photo). Every photo gets its own fingerprint; phones get photo 1 and all fingerprints (`network/gs1ph-*` `ems`,
  `network/skus` `ems`, ≤12) and recognise the pack offline with the photo reader; the photos themselves stay on `admin/skugal-<0..49>` (Super Admin only). Fixed:
  the first fingerprint of a session failed (`gsEmbed` read TensorFlow before loading it). Gemma 4 on phones still reads shelves its own way; Qwen is Next.
  Tests: `admin-terminal/gs1test.js` (52/52).
  **More companies (owner, 2026-12-28: "more company lists"; list v10):** 58 companies, 2,114 lines (was 44 / 1,924): + Republic Biscuit (Rebisco, Hansel, Choco Mucho),
  Lamoiyan (Hapee), Splash (Maxi-Peel, Skinwhite), Kimberly-Clark, Uni-Charm, Gardenia, Lemon Square, Pascual Laboratories (Ascof moved here from Unilab), Philip Morris
  Fortune Tobacco, JTI, Fonterra, Abbott, Reckitt, SC Johnson; Unilab 5 → 26 lines. General knowledge, "to check"; the auto-add puts them in `network/skus` once (`v` 10).
  "Champion" stays Peerless (detergent); the cigarette is the line "Champion Cigarettes".
  **Phone recognition test (2026-12-28):** `phonerecog.js` (PACKS=<pack .jpg> MODEL=<ai/pf4>, both outside the repo): 28 real PH pack photos fingerprinted in
  `network/skus`, 10 more not in it, 4 made-up re-takes each, the app's own `skuPhotoNear` on the phone, offline. 1 photo a product → 3 gallery photos: right first
  101 → 109/112, far shots 17 → 25/28; named by itself with the shelf rule (≥0.80, 0.03 ahead) 84 → 98/112, outsiders 0/40 both. The 0.68 "Not in your store yet"
  pick list also offers outsiders (19 → 32/40 in the list; a tap is needed), threshold unchanged. ~130 ms a fingerprint on the test computer; not timed on a real phone.
  **Stricter pick list (owner, 2026-12-28: "Yes"):** "Not in your store yet" (`skuPhotoNear`) shows only when its first pack is ≥ 0.72 (`PFM.uni`, was 0.68) and
  0.04 ahead of the next (`PFM.uniGap`). Same 38 packs (30 in, 8 out, 4 re-takes each), before → after: 3 photos a product, outsiders in the list 25/32 → 4/32,
  right product offered 117 → 115/120, wrong product offered 1 → 0; 1 photo, outsiders 14/32 → 1/32, right 109 → 105/120. The shelf rule (0.80) is unchanged.
  **Pack photos by name (owner, 2026-12-28: "Can we add photos for now"; list v11):** `#kwShelfSkus.lp` = 296 Open Food Facts pack photo paths for store-shelf, FMCG
  and company lines (looked up by name outside the repo: Philippine products only (480 / 0748485 code or sold in PH), every name word, same size when both say one,
  no extra flavour word, ≤1 extra word; 2,504 names → 296). The auto-add puts them on the `network/skus` items as `ph` + `phSrc` "Open Food Facts (by name, check it)"
  (and fills items added earlier with no photo); `gsShelfFp` then makes each photo's fingerprint in that browser (≈1 a second, saved every 20) so phones
  recognise the packs offline. Photos are links (CC BY-SA), to check. The fingerprint run is not covered by a test (auto-add is off in gs1test).
  **Barcodes first, then photos (owner, 2026-12-28: "barcode first next photo"; list v12):** a new strict name search over all 2,504 names (same rules + a valid
  GS1 check digit, ≤1 extra word, 480 / 0748485 preferred) found 300 barcodes; with the earlier search's (re-checked: the old check-digit code used the weights in the
  wrong order; 2 of the 70 published codes were invalid and are gone), one product per barcode → `lc` 246 (was 70). Photos come from the barcode's own product first,
  then by barcode on Open Food Facts (2 of 38 more), then the name search → `lp` 299. `gsLcOf` now gives FMCG and shelf items without GS1 a barcode too (codeSrc
  "Open Food Facts (to check)"), and the auto-add fills codes on items added earlier. Test: gs1test 56/56 (every `lc` check digit right, one product per barcode).
- **📱 Product codes from the phones + 📜 Terms & Conditions (owner, 2026-12-28: "store app users all users can help contribute name of product + barcode or qr code";
  "its part of helping kelson agreement we get it from the phone data and record to super admin"; "terms and condition is permanent once checked"; "all terms and
  condition only inside the settings, its hidden need to click first to see the full terms"):** no extra button in the store app. The store summary's `learned.add`
  = [name, code, size, kind] for each product's barcodes / QR codes (`collectLearned`, ≤600; `skuCodeKind`: gs1 / bad check digit / barcode / qr; payment QR codes
  `000201…`, phone numbers and emails are never sent), only with "Help KELSON learn" (`shareFilter` drops `learned` otherwise). Super Admin terminal → SKU Universe rail
  **📱 From phones** (`gsPhLoad`/`gsPhShow`): one tile per code (most used name, other names, how many stores); GS1 codes the list has show their pack; codes from real
  stores not yet in the SKU universe are recorded by themselves in `network/skus` ("to check", `src: "phone"`, `stores`; `kw-admin-phauto` "off" stops it); demo-only
  codes are listed, never recorded. Settings → **Terms & Conditions** (`termsCard`, before Privacy & my data): "Show Terms" opens the terms (`TERMS_TEXT`, EN/TL/ID; no
  revenue office, no admin, no selling of data), "I agree" + Confirm; confirmed = `store.terms {v, at}`, kept for good (box locked, the date shown). Choosing what is
  shared stays in Privacy & my data and can still be turned off (data privacy law). Tests: `terms.js` (9/9), `admin-terminal/gs1test.js` (54/54).
- **🧹 Daily shelf picture cleanup (owner, 2026-12-26: "yes because we already extracted the data and already saved and box"; built 2026-12-27):** phones send
  only small pack pictures (`reports/<store>/shelf/unknown`, each with its shelf row `r`), never whole shelf photos. When every picture of one store's shelf for one
  day is checked in the terminal (named and saved, or ✕ Not a product), `unkClean` keeps the clearest (most fine detail, `unkSharp`; marked `checked`, so no
  terminal lists it again) and deletes the rest from the hub doc; unchecked pictures stay. Runs 20 s after the terminal opens (once every 6 h), every 6 h, and
  8 s after a picture is checked; the ❓ From stores tab shows the last run. Test: `admin-terminal/gs1test.js` (47/47).
- **📍 Areas & stores in the MVP Super Admin (owner, 2026-12-27: "i like this find a way where to put this", the terminal's Stores & areas):** Stores & sales →
  📍 Areas & stores (`viewAreas`, `#admin-areas`): Luzon / Visayas / Mindanao chips, tiles (stores, SKUs, shelf photos, units sold 30 days, % low stock), best
  sellers, fast-moving FMCG, invisible commerce, and every store (summaries + surveyed shelf albums, (Demo) marked) in one searchable table; a row opens the store.
  No money shown. The dark terminal look was tried in the MVP and taken back out the same day (owner: "you broke it", "bring my kelson mvp"): the store MVP stays as it was; the dark Areas look lives only in the separate **Super Admin KELSON** artifact. **On the terminal's main page too** (owner, 2026-12-27: "Add to terminal page"): `#saPanel` at the top of the page (owner: "just put it i trust you") shows the same Stores & areas view
  (loaded after sign-in, store table scrolls inside); **One view only** (owner, 2026-12-27: "Two Stores areas views" redundant): the full-screen copy is gone (no ⛶ Full screen); the header's 🛡 Stores & areas jumps to this panel and lights it up; the panel has ⟳ Sync. **Header (owner's screenshot, 2026-12-27):** "App tour" and "🛡 Super Admin" crossed out → gone; **🛡 Stores & areas** (`#saBtn`) sits right after 📦 SKU Universe; the 3 cards stay in one row (`.saGrid3`, one column under 760 px); **📥 Import data file** (`#saImport`, `#saPanelImport`) in Stores & areas opens the same KELSON-file import (progress in `#saImpMsg`), then reloads the view. The live hub had no `visual/` docs on 2026-12-27 (the data copy was never imported there), so the copy was put in the owner's own Google Drive (private) to import from the terminal. **Import fixes (owner, 2026-12-27: "Import failed"; no import request reached the hub):** the import says it started, a file that isn't JSON says so in plain words (download again from Drive, not a preview page), the data copy's own result is no longer replaced by "0 stores and 0 photos", the result shows in a box until OK, a KELSON file can be dropped onto Stores & areas, and every import leaves `admin/importlog` in the hub (message, file names and sizes, browser; Super Admin only) so the team can read why. Still nothing reached the hub on v262/v263, so each step now writes `admin/importlog` (`step`: button clicked → file chosen / no file chosen → result) and the file picker has no type filter (a Drive download may end in .txt).
- **📸 Shelf photo lock, 3 times a day (owner, 2026-12-27: "for kelson branch it requires to take photo 3x a day with pop up shelf scan photo for super sari sari store
  and [partner stores] only the app will lock until you take photo"):** Store settings → "📸 Shelf photo 3 times a day" (`shelfLockCard`, sari-sari / grocery only,
  owner PIN): Off / 🏪 Super sari-sari store / 🤝 Partner store (`store.shelfLock`; no other company's brand name in the app). Slots: morning 6–12, noon 12–17,
  evening 17–22 (`SL_SLOTS`). While a slot has no photo, a full-screen pop-up (`#shelfLockOv`, `shelfLockCheck`: on every draw, every 30 s and on return; Esc
  doesn't close it) asks for a camera photo (`#slTake`); taken → the slot is saved in the store profile (`store.shelfLog`, 14 days, every device of the store)
  and the photo opens in Shelf Scan. It never covers a sale in the cart, the kiosk, a locked kitchen, the stock helper or Super Admin. The photo goes to KELSON
  (Shelf photos submissions, `lock: slot`) only with "Help KELSON learn"; the phone apps have no uploader, so there it stays on the phone. Not checked on a real
  phone. Test: `shelflock.js` (13/13, the page's clock moved to 8:00, 13:00, 18:00, 23:00).
- **Shelf Audit reads with Gemma 4 first (owner's decision, 2026-12-15):** the Super Admin's "Count facings (AI)" / "Read N photos"
  (`scanAuditPhoto`) uses Gemma 4 on this computer (127.0.0.1:8080), else the desktop through the admin-only hub doc `admin/link-app`
  (the terminal's `deskServe` answers it into `admin/link-desk`, photos up to 1200 answer tokens), else the online reader. Gemma 4 reads in
  parts (3 rows × halves); saved with `readBy`. It still names fewer products than the online reader: the team checks. The desktop kits
  now load Gemma 4's vision file (mmproj) on Mac/Linux too, and Windows picks the model by memory like the others (kit 1.1.9).
  Test: `auditgemma.js` (`AG_GEMMA=1` = the real Gemma 4).
- **KELSON AI downloads by itself (owner's request, 2026-12-15):** the store app (`autoGetPhoneAI`) and the Super Admin app
  (`autoGemmaPhone`) start the one-time Gemma 4 download ~8 s after opening, again on return to the app / back online / every 15 min,
  only on a capable phone, on Wi-Fi (the phone refuses mobile data), with enough free space, resuming where it stopped; one notice
  says the size. Pause (`kw-ai-auto` off) stops it for good until Download is tapped. Test: `aiauto.js`.
- **Nothing is saved without the person's check.** Receipt lines go to stock-in to check, a bill goes to the bill form,
  Text Scan only shows text to copy.
- Change a matching threshold only with a before/after test run, and report the numbers.
- Speed matters on cheap phones: say how long a change makes a photo read.

## Testing

- App: `scripts/mvptest/harness/run.sh` (one line per suite: pass, fail, error or timeout). Scanner suites:
  `scanhub.js`, `rcptnew.js`, `billscan.js` (company, account no., amount, due date), `handwrite.js` (handwriting fixer + study card), `learnloop.js` (pack test on the phone, Super Admin, Claude hand-off), `scanai.js`. Set `READERS=<gh-pages app/>`
  so the reader suites read offline. Next.js:
  `npm test`, `npm run lint`, `npm run typecheck`.
- Real photos used for testing stay in a private folder outside the repo.
- Report results as they are: say which tests ran, what failed, and what wasn't run.
