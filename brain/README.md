# KELSON Brain (standard library only)

A self-learning chat engine: rules and memory first, word-similarity second, teach-back third, neural last (off).
Rules: see `CLAUDE.md`. Needs Python 3.8+ and nothing else.

## Launch
```bash
cd brain && python3 main.py          # terminal chat (type /help)
cd brain && python3 app.py           # web app → open http://127.0.0.1:8000
```
Tests: `cd brain && python3 -m unittest -v test_brain.py` (15 tests, Phases 1–3).

## Phase 1 — check
1. `How many black coffee are left?` → 48 left (Tier 1).
2. `wat tim do u opn` → opening hours (Tier 2, typo forgiven).
3. `what is the wifi password` → teach-back (Tier 3); answer it; ask `is there a wifi password` → your answer.
4. `Remember: Cooking Oil 1L, 10 pieces, 85 pesos`, then `Log: supplier came late`; both appear in the logbook.

## Phase 2 — check (without losing data)
1. Multi-turn: `How many black coffee are left?` → `How much is it?` → `Compare that with white coffee` → `Update the first one to 25`. `/context` (CLI) or the **Active context** pill (web) shows what is remembered (last 5 turns).
2. CSV: `/import data sample_data.csv` → 2 added, 1 updated, 2 skipped with reasons; `/import qa sample_qa.csv` → 2 added, 1 merged. `brain.json.bak` and a `backups/` snapshot are written first.
3. `Daily summary` (or **Daily Summary** button, or `/summary yesterday`) → a plain-language recap.

## Phase 3 — check
1. Synonyms: `Teach synonym: kape = coffee`, then `ilan pa ang black kape` → Black Coffee Sachet. `/synonyms` lists them; the web **Synonyms** tab adds/removes. Teach-back also learns a synonym when a new question differs from a known one by one word and you give the same answer.
2. Tuning: `/tune similarity_threshold 0.9` → `can i pay with my phone wallet` now asks to be taught; `/tune similarity_threshold 0.55` → answered again. Invalid values are refused; every change is logged and snapshotted.
3. Backups: `/backup`, make a change, `/restore <file from /backups>` → the change is gone; the state before the restore was snapshotted too. Only the last 10 snapshots are kept.
