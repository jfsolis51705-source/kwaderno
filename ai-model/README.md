# KELSON meaning model

A small neural network that KELSON trains itself, used as engine 1 of the customer chat (with engine 2 "words" and engine 3 "product/price").
It runs on the phone in plain JavaScript (`scanner-pwa/meaning.js`), about 1 MB, nothing is sent anywhere. No third-party model weights.

- **What it does:** turns a question into 64 numbers ("meaning") and names one of 21 intents (hours, location, delivery, payment, credit, price, in stock, order, booking, contact, menu, returns, discount, wholesale, wifi, parking, seating, greeting, thanks, wants a person, not about the store).
- **Languages:** English, Tagalog/Taglish, Urdu script, Roman Urdu.
- **How:** hashed words, word pairs and 3–4 letter groups → 16,384 × 64 table (int8) → tanh → 21 intents. Trained with numpy (`train.py`) on `seeds.py` with spelling-mistake and filler variants.
- **Honest results** (`test2.json`, 70 questions written after training): intent right 91.4%. End to end with a typical store's answers: right 80%, passed to the owner 16%, wrong 4% (rules alone: right 43%, wrong 14%).
- **Build:** `python3 train.py 3` → `kelson-meaning.json` (deterministic). Deploy it next to `shop.html` (GitHub Pages) and publish it with the app as `ai/kelson-meaning.json`. The trained file is not committed here (build output).
- Prices and stock never come from the model: they come only from the store's own list (engine 3). Unsure questions go to the owner.

## Daily practice and forecast (`scanner-pwa/sim.js`)
Built from `sim-core.js` plus the question bank in `seeds.py` (wrapped as `SIMDATA`). Each day, on the owner's phone, it makes 120 pretend customer
questions (new spelling mistakes, fillers, the store's own products), runs them through the 3 engines with the store's real answers, and scores:
right / passed to the owner / wrong / no answer yet ("gaps"). Misses that have a right answer become practice phrasings (max 10 per answer; the owner can
switch this off or reset it). The question mix follows a forecast: business type, payday, weekend, season, and the store's own customer messages.
The practice uses the same phrasing patterns the model was trained on, so its score is higher than with real customers; the honest number is `test2.json`.

## Owner question bank and owner model
- `bank.py` + `bank_kw.py`: 26 everyday problems (sales down, small profit, late supplier, credit not paid or disputed, cash short, expired sale,
  brownout, lost phone, typhoon, theft, selling online, fake buyers, coffee shop, cost per cup, no-shows, service pricing, kiryana in Pakistan,
  second branch, data privacy, wrong chat answer, stock mismatch, cheaper competitor, too many products, e-wallet). Each is answered with critical
  thinking (what is happening → check your numbers → options → decide) in a short human paragraph ("say": Tagalog, English, Urdu), bullets and steps.
- `train_owner.py`: the owner model, trained on all of KELSON's answers (titles, the ways stores asked, keyword phrases) plus the store-data reports.
  Input `kbdump.json` is exported from the app (`kbAll()` and `INTENTS`). Output `kelson-owner.json`, published with the app as `ai/kelson-owner.json`.
- Honest result on `owner_test.json` (69 questions written before training, never seen): right 59%, sent to KELSON 32%, wrong 9%
  (word search alone: right 46%, wrong 10%). Questions not answered go to the Super Admin, where Claude drafts an answer (with a short human
  paragraph in Taglish, English and Urdu) that every store then answers offline.
