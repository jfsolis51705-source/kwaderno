# Mobius Chat: the 100 sari-sari questions

`chat100.json` is built into the app (`demo/kwaderno-mvp.html`, script `kwChat100`). Each of the 100 questions has:
- the question in English and Tagalog, plus other phrasings,
- a core idea and 10 answers that say the same thing in different words. The chat walks through them, so the same question never gets the same words twice in a row.

Rules applied while building (`build_q100.py`): no brand or fintech names (replaced with plain words); tobacco advice follows local rules (Indonesia bans single-stick sales); medicines limited to FDA household remedies; e-wallet cash-in/out only as an authorized agent; no shaming or labour to settle debts.

`test100.json` holds one phrasing per question, written before the answers, for an honest score. Latest (30 Nov 2026): 48 of 94 right on the first try, 9 more asked "which do you mean?" (6 offered the right one), 6 Urdu phrasings skipped.

Next: Tagalog wording for the answers to questions 31–100 (only 1–30 have a Tagalog answer today).
