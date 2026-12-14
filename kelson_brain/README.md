# KELSON AI brain v2 — offline-first, at most 5% online AI

The core is standard-library Python. It runs with no network and keeps everything in one readable file, `memory.json`. Online AI is used only when the rules and memory have no good answer, the phone is online, and online calls are still within 5% of all requests. A good answer from online AI is verified and saved. After it is verified 3 times, or once if the owner approves it, it becomes a rule, so the next time it is answered offline.

This follows the owner's idea of "the whole app in 4 lines": the front end shows, the back end decides, the database remembers, and AI understands and writes. Here, AI writes only until the database has learned the answer.

## Run

```bash
python3 -m kelson_brain.stages all      # A: 1-year simulation → B: snapshot copy → C: remove plugins → D: native replacement
python3 -m unittest discover -s kelson_brain/tests -t .     # 13 tests
python3 -m kelson_brain.plugins.typer_cli --help            # the same stages with the Typer trial CLI
```

Outputs go to `kelson_brain/runtime/` (memory.json, reports, `native_system/`) and `kelson_brain/snapshots/year1_copy/` plus a timestamped copy. Both folders are git-ignored. The latest year report is in `REPORT-year1.md`.

## How a request is handled (five pillars, `core/engine.py`)

1. **Normalize (offline).** Typos and text-speak are mapped to canonical words. The seed shortcuts come from the app's Tagalog and Indonesian fixes, and the owner's own aliases come first. Matching rules, past verified answers and corrections are gathered.
2. **Route.**
   - Tier 1 is an exact rule.
   - Tier 2 is similarity against memory. It needs a similarity of 0.62. If two different answers score too close, it doesn't guess.
   - Tier 3 is online AI, only on a miss, only online, and only while `(calls + 1) / requests ≤ 5%`. Vague, gibberish or unsafe inputs never spend that budget.
   - Anything else is escalated to the owner and quarantined.
3. **Tools.** Low-risk actions (price or stock lookup, notes, summary) run automatically. High-risk actions (set price, delete, bulk stock change, refund) wait for the owner's approval.
4. **Verify.** Each answer is checked for schema, recorded corrections and completeness. Answers that name an outside AI or brand are rejected. There are at most 2 retries, then the request is escalated.
5. **Consolidate.**
   - Verified answers are promoted to `hard_rules` after 3 repeats, or straight away when the owner approves.
   - When a question differs from a known one by one word, that word is learned as an alias.
   - The owner's corrections go to `correction_ledger` and are used as negative checks.
   - The episodic log is pruned to 3000 entries, while daily summary statistics are kept.

`memory.json` has the four buckets `hard_rules`, `aliases_map`, `episodic_log` and `correction_ledger`, plus `stats`, `quarantine` and `meta`.

## Plugins: trial, then removed

| Kind | Trial plugin (free, open source) | Native replacement (kept) |
|---|---|---|
| Similarity | Sentence Transformers (all-MiniLM-L6-v2 etc.), which skips itself if the model can't be downloaded; scikit-learn TF-IDF (BSD-3) | `NativeSimilarity`: word plus character 3-gram TF-IDF, cosine |
| Validation | Pydantic v2 (MIT) | `NativeValidator` |
| CLI / report | Typer and Rich (MIT) | argparse plus `PlainReporter` |
| Tier 3 | Simulated online AI (simulation only, no network); smolagents hook (Apache-2.0, off unless installed and configured) | `NativeFallback`: escalates to the owner instead of guessing |

The core never imports `plugins/`, and a test checks this. No AGPL code is used.

## The four stages

- **A.** A 365-day simulation with 10 to 50 requests a day. The mix is routine, variant (typos, text-speak, word order), ambiguous, error and injection, and tool actions. There is no data on Sundays and no signal on about 1 day in 5. The owner reviews once a week. The 100 real owner questions in `data/chat100` are the workload, and 20 of them are seeded as day-0 rules.
- **B.** `memory.json` and the report are copied to `snapshots/year1_copy/` and a timestamped folder, and the sha256 is checked.
- **C.** `runtime/native_system/` is built without the plugin code. A clean process (`python -I`) then shows that it runs with the network blocked and that none of these were imported: sklearn, scipy, pydantic, rich, typer, sentence_transformers or `kelson_brain.plugins`.
- **D.** The native system loads the copied `memory.json` and is compared with the trial system on 848 unseen offline requests. Both are checked for the same decisions, correctness and offline hit rate, and the copied memory file is confirmed unchanged.

## Honest limits

- Tier 3 in the simulation is a stand-in. It is mostly right, and sometimes wrong or malformed on purpose. No real online model was called.
- Real-life numbers will depend on real questions. The simulation shows that the rules hold: the 5% cap, retries, promotion and continuity after the plugins are removed.
- The embedding plugin did not run here because the model download is blocked in this environment. It skips itself with a clear message and the native scorer works alone.

## In the app and in Mobius (browser edition)
`web/kelson-brain.js` is the same design in plain JavaScript (rules → TF-IDF memory → online AI ≤5% → "did you mean"),
with `web/howto-kb.json`: 43 how-to topics made from the KELSON App Tour (scanner, adding stock, utang, receipts, logbook,
branches, shop link, Super Admin…), each with English/Tagalog/Indonesian questions, the steps, the app screen and the tour step.
- **KELSON app → Mobius guide** (round "M" button, bottom left): answers offline; online KELSON AI only on a miss, within 5%;
  "Open it in KELSON" goes to the screen; tapping a "did you mean" choice teaches it (memory stays on the phone).
- **Mobius (J.A.R.V.I.S.)**: how-to questions answered by the same brain, offline only (Mobius uses AI only for build
  instructions); "Show me" plays that step of the animated system tour.
