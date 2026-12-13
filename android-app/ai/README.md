# KELSON AI on the phone (optional)

An open model, **Gemma 4 E2B** (Apache-2.0, Q4_0 + vision projector, ≈3.4 GB), run on the phone's own CPU with
**llama.cpp** (MIT, pinned in `build.sh`). Nothing is sent anywhere: photos and questions stay on the phone.

- `kelson_reader.cpp/.h` — load the model, read a photo or answer a question (Gemma turn format, thinking off).
- `kelson_jni.cpp` — the bridge to `com.kelson.store.KelsonAI` (Java), which the app's pages reach as `window.KelsonAI`
  and, through `scripts/offline-edition/ai-bridge.js`, as `window.kwAI`.
- `test_main.cpp` — `kr_test`, the same core on a computer, used by `scripts/scanner/aipagetest.js`.

Who gets it: 64-bit ARM phones with the dot-product instructions (`asimddp`) and ≥ 5 GB RAM reported (sold as 6 GB). Phones with ≥ 3.4 GB reported (sold as 4 GB) may download it too and are told it runs slower; if the phone closes the app while it reads (out of memory), a `busy` marker left in the model folder sets the state to `crashed`, KELSON AI is not used again until the owner taps Try again (`retry()`).
The owner starts the one-time download in Settings; each file is checked against its SHA-256 before use.
The library ships inside the APK as an asset (not `lib/`), so the APK still installs on 32-bit phones.

What uses it (each falls back to the usual path when it is missing):
1. Logbook: reads the whole page and **adds** its lines as candidates (stage 2); the owner still checks the words and
   the lines before anything is saved.
2. Shelf check: names the products it can see, with rough counts, shown for the owner to check (not saved).
3. Chat helper: answers only when KELSON's own brain isn't sure, from how-to notes; it never gets the store's records.
4. Mobius JARVIS: answers from JARVIS's notes when the page runs inside the app.

Measured on a 4-core x86 computer (not a phone): page read ≈ 10.6 s, model load ≈ 2–4 s, chat answer ≈ 1–5 s.
Phone speed is not measured yet.
