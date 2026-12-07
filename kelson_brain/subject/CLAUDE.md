# KELSON Subject engine — rules every chat follows

This is the shared chat foundation for KELSON (Ask KELSON in the app), the Mobius Chat Simulator and the
Mobius J.A.R.V.I.S. console. Python edition: `engine.py`. Browser edition: `../web/subject-engine.js`
(same rules, same `data/smart_kb.json`).

## Invariants
- Python standard library only. No paid APIs, no ML libraries. Works offline.
- `data/smart_kb.json`: `topics[]` with `topic_id` (T001…), `subject`, `node` (zodiac owner), `title`,
  `core_truth`, `questions_10` (exactly 10), `answers_10` (exactly 10, all different, all saying the core truth).
  Additive changes only; never rename these keys.
- Edit facts in `topics.py` (one core truth + steps per topic) and re-run `python seed_kb.py`; all 10 answers follow.
- Every write is atomic (temp file + `os.replace`); teach-back snapshots the KB to `backups/` first (last 10 kept).

## Answering order
1. Policy: no weather forecasts, no competitor comparisons, nothing outside the store and KELSON. Redirect politely.
2. Follow-ups ("simpler", "another way", "isa pa", "combine with previous topic") reuse the 5-turn context.
3. `Subject: <topic>` locks to that bucket (+0.40). Synonyms in `data/synonyms.json`.
4. TF-IDF + trigram match over all questions; answer at ≥ 0.72.
5. Below that, or for a one-word question, or when two topics tie: ask back ("Did you mean…?") with the closest
   questions and `Subject:` keywords. Never guess. Offer `/teach`.
6. Online search (optional `searcher`) only for in-domain questions the KB can't answer; cite `[1] Title - URL`
   and say when a result is unverified.

## Voice of the answers
Practical, warm, plain English or Taglish. Short sentences. Steps the user can do now. No sci-fi persona in the
customer-facing KELSON chat (J.A.R.V.I.S. tone is only for the owner's console).

## Tests
`python seed_kb.py && python -m unittest test_engine.py`
