# KELSON meaning model

A small neural network that KELSON trains itself, used as engine 1 of the customer chat (with engine 2 "words" and engine 3 "product/price").
It runs on the phone in plain JavaScript (`scanner-pwa/meaning.js`), about 1 MB, nothing is sent anywhere. No third-party model weights.

- **What it does:** turns a question into 64 numbers ("meaning") and names one of 21 intents (hours, location, delivery, payment, credit, price, in stock, order, booking, contact, menu, returns, discount, wholesale, wifi, parking, seating, greeting, thanks, wants a person, not about the store).
- **Languages:** English, Tagalog/Taglish, Urdu script, Roman Urdu.
- **How:** hashed words, word pairs and 3–4 letter groups → 16,384 × 64 table (int8) → tanh → 21 intents. Trained with numpy (`train.py`) on `seeds.py` with spelling-mistake and filler variants.
- **Honest results** (`test2.json`, 70 questions written after training): intent right 91.4%. End to end with a typical store's answers: right 80%, passed to the owner 16%, wrong 4% (rules alone: right 43%, wrong 14%).
- **Build:** `python3 train.py 3` → `kelson-meaning.json` (deterministic). Deploy it next to `shop.html` (GitHub Pages) and publish it with the app as `ai/kelson-meaning.json`. The trained file is not committed here (build output).
- Prices and stock never come from the model: they come only from the store's own list (engine 3). Unsure questions go to the owner.
