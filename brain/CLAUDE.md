# KELSON Brain — permanent project rules

A self-learning conversational engine in **pure Python standard library**. No neural networks, no embeddings,
no external AI APIs, no pip packages. Files: `brain_engine.py` (engine), `main.py` (terminal chat),
`app.py` (local web app on `http.server`), `brain.json` (memory), `backups/` (snapshots), `test_brain.py` (tests).

## 1. Four-tier architecture (neural = strict last resort)
| Tier | What | Where |
|---|---|---|
| 1 | Deterministic rules and memory: commands (`Remember:`, `Update …`, `Log:`, `Teach synonym:`, `Alias:`), slot parsing (item, field, number), synonym normalisation, `data_records` / `logbook` lookups, summaries, compare, low stock, context pronouns | `Brain._tier1` |
| 2 | Lexical similarity: tokens, stop-words, TF-IDF cosine + `difflib.SequenceMatcher`, typo mapping with `fuzzy_min_ratio` | `Brain._tier2`, `Brain.match_qa` |
| 3 | Teach-back: below `similarity_threshold`, ask the user, save the Q&A permanently, grow variations, learn synonyms | `Brain.teach` |
| 4 | `neural_fallback(query, context)`: disabled stub, runs only if Tiers 1–3 fail **and** `ENABLE_NEURAL_FALLBACK = True`. It can never write `brain.json`. | module function |

## 2. Locked `brain.json` schema
Never rename or delete these keys or their fields. New things are **additive only**, read with `.get()` defaults
(see `Brain._upgrade`), so older files keep working.
- `data_records`: list of `{name, quantity, price, notes, updated_at}`
- `qa_memory`: list of `{question, variations[], answers[], times_asked}` (+ additive `id`, `created_at`, `updated_at`)
- `logbook`: append-only list of `{ts, kind, text, ...}`; kinds: `user`, `learn`, `data`, `note`, `fact`, `import`, `summary`, `synonym`, `tune`, `backup`, `restore`, `fallback`, `system`
- `synonyms`: base `{alias: canonical}`
- `settings`: see section 3
- Additive (Phase 3): `learned_synonyms {alias: canonical}`

## 3. Settings and thresholds (`settings`, all with safe defaults)
| Key | Default | Meaning |
|---|---|---|
| `similarity_threshold` | 0.55 | Tier 2 answers at or above this score; below it → Tier 3 teach-back |
| `variation_learn_min` / `variation_learn_max` | 0.50 / 0.85 | an answered question scoring in this band is saved as a new variation |
| `fuzzy_min_ratio` | 0.82 | typo mapping of words and item names (`difflib` ratio) |
| `merge_similarity` | 0.80 | CSV Q&A import / teach-back merge into an existing entry |
| `low_stock_level` | 5 | quantity at or below this is "low stock" |
| `context_window` | 5 | turns kept in the sliding conversation window |
| `max_snapshots` | 10 | timestamped snapshots kept in `backups/` |
| `currency` | ₱ | shown before prices |
Tuning is validated (0–1, min < max), logged, and snapshotted.

## 4. Saving and safety
- Every save: copy current file to `brain.json.bak`, write a temp file, `os.replace` (atomic).
- Snapshots: `backups/brain_<timestamp>_<reason>.json`, last `max_snapshots` kept. Taken manually, before CSV imports,
  before tuning, and before any restore (so a restore can be undone).
- CSV import also writes `brain.json.bak` first. Malformed rows are skipped and reported, never half-written.

## 5. Edit rules (non-breaking)
1. Scoped edits only: change the target function or UI panel, never rewrite working routing or teach-back.
2. No new dependencies. Standard library only.
3. Every new field: additive, `.get()` default, upgrade in `_upgrade`.
4. Run `python3 -m unittest -v test_brain.py` after every change; all tests must pass.
5. `/debug` must keep showing: tier, score, intent, resolved items, and context.
