# KWADERNO network hub (Supabase)

The backend for store accounts, called "the hive" in the deck. Super Admin is the queen and each store phone is a worker bee. Each sale, customers and utang names stay on the phone. The hub only holds what each owner chose to share.

- **Project:** Supabase `kwaderno` (`njzuhthfvlaapzgzosbu`), region `ap-southeast-1` (Singapore), free plan.
- **Applied migrations:** [`supabase/migrations/`](supabase/migrations).

## Tables

| Table | Holds | Who can read | Who can write |
|---|---|---|---|
| `stores` | Name, area, privacy version, level 1/2 choices, deletion request | The owner, store members, admins | Anyone signed in can create their own; the owner can update |
| `store_members` | Owner and staff of each store | Members, admins | The owner adds or removes staff |
| `branches` | Branches of a store | Members, admins | The owner |
| `summaries` | One row per store and branch: `basic` (always), `learn` (level 1), `sales` (level 2) | Members, admins | Members |
| `credit_applications` | Level 3: one consent per application, `waiting` or `withdrawn` | Members, admins | The owner applies or withdraws |
| `network_docs` | What the queen sends down: engine pack, discount rules, insights, knowledge | Anyone signed in | Admins |
| `admins` | Super Admin accounts | Each admin can see only their own row | Database owner only |

## What the server enforces

These rules apply whatever an app sends.

- **Level 1 off:** `learn` is dropped. **Level 2 off:** `sales` is dropped.
- **Turning a level off** clears what was already stored at that level.
- **Money never travels in level 1:** `r30`, `cost`, `utang`, `days`, `mix` and `customers` are removed from it.
- **Customer names never travel in level 2:** `customers`, `customerNames` and `receipts` are removed from it.
- **`basic` keeps only three fields:** products, lowStock and lastActiveAt.
- **A deletion request** stops all further sync for that store.
- **Credit applications** can only be `waiting` or `withdrawn`. Nothing in the hub sends data to a lender.
- **`area_report()`** works only for admins, and only returns cities with 5 or more stores. Use it for anything that leaves KELSON.

## Tested

The SQL test was run inside a transaction and rolled back.

- **Owner:** became the owner member; level filters held; turning level 2 off cleared sales; customer names were stripped; the credit status guard held.
- **Another user:** saw 0 stores and 0 summaries, and was blocked from writing summaries and network docs.
- **Admin:** saw every store and credit application, and wrote network docs.
- **`area_report()`:** showed Marikina with 5 stores (3 of them sharing sales); left out Batac, with 1 store.
- **After a deletion request:** sync was refused.

## Open items
- Security advisor: clean (0 warnings) after migrations 0003 and 0004 moved the helper functions into a private schema.
- Super Admin: the owner's email is on a private list (migration 0005). The account becomes Super Admin automatically once it signs up and the email is confirmed. Fastest way: Supabase dashboard → Authentication → Users → Add user → Create new user, with "Auto Confirm User" ticked. To add another admin email: `insert into private.admin_emails(email) values ('<email, lowercase>');`
- Sign-in: email sign-in is on by default in new Supabase projects; phone (SMS) sign-in needs an SMS provider in Auth settings.
- Connecting the app: the KWADERNO artifact runs inside claude.ai and keeps using its built-in database. A standalone build or the scanner app connects with `@supabase/supabase-js`, the project URL and the publishable key (Settings → API).

## Sync for the downloadable app (migrations 0006–0007, function `kw-signup`)

The install link and the Android app sign in to this project and sync the same **shared** data the online version shares. Every sale, customer and credit record still stays on the phone.

| Table | Holds | Read | Write |
|---|---|---|---|
| `kw_owners` | Which account owns which phone's store id | That account, admins | The account claims its phone's id once |
| `kw_docs` | Shared documents by path: `stores/<id>` summary and its questions/orders, `claims/<id>`, `reports/<id>`, `mfrview/<id>`, `network/*`, `library/*`, `admin/*`… | Own store's paths; `network`/`library` for every account; everything for admins | Own `stores`/`claims`/`reports` paths; everything else admins only |
| `kw_backup` | The store's records, **encrypted on the phone** (AES-GCM, key from the owner's password via PBKDF2, 310,000 rounds) | Only that account (not admins) | Only that account |

- **The server enforces sharing levels** on `stores/<id>` (trigger `kw_docs_guard`), whatever a phone sends: level 2 off removes money totals; level 1 off removes products, stock and expiry; customer names are always removed. After a deletion request, that store can no longer write.
- **Removals** are kept as `deleted` markers so every phone learns about them; there is no delete permission.
- **Accounts:** `kw-signup` creates confirmed accounts (email + password, 8+ characters), with a limit of 10 per hour per network address. Super Admin emails are refused there and must sign up with email confirmation.
- **Tested** (SQL in a rolled-back transaction): the owner reads its own store, another store sees nothing and cannot write or claim it, anonymous users get nothing, an admin sees stores but not backups, the level filters work, and the deletion lock holds. The app's sync was tested against a stand-in server with two stores and a Super Admin: summaries went up, answers came down, an offline change went up once online, and a new phone restored a store from the encrypted backup.
- **Open:** password reset (no email service yet); leaked-password check (paid plan); the online claude.ai version and this project are two separate networks.

## KELSON reading server (migration 0008, function `kw-read`)

- Signed-in phones send a logbook page or receipt photo (at most 2, ~1600 px) with the app's reading instruction; the
  function reads it with KELSON AI and returns `{text}`. Text-only requests are refused (photos only).
- Limits: 40 reads per account per day, 1500 per day in total (`kw_read_allowed`). The log (`private.kw_read_log`) keeps
  only the account id, time, ok, milliseconds and tokens, for 90 days. No photo or text is stored.
- Super Admin usage: `select * from kw_read_usage()` (reads per day, accounts, tokens, average time; Super Admins only).
- Switch it on: Supabase dashboard → Edge Functions → Secrets → add `ANTHROPIC_API_KEY` (the owner does this; never in
  code or chat). Without the secret the function answers `not_set` and the phones keep reading offline.

## Super Admin terminal (migration 0009, function `kw-admin-ai`)

- `kw_settings.claude_on`: the "Claude AI" switch. `kw_ai_state()` (any signed-in account) reads it; `kw_set_claude(on)`
  (Super Admins only) changes it. Off stops `kw-read` and `kw-admin-ai`.
- `kw_admin_overview()`: the terminal's counts (Super Admins only; counts, no names).
- `kw-admin-ai`: Super Admin questions answered by Claude from the numbers the terminal sends; 300 answers a day
  (`kw_admin_ai_allowed`), nothing kept. Uses the same `ANTHROPIC_API_KEY` secret.
- Replies to store reports are written to `kw_docs` `reports/<store>` (admins may update it); the store's phone shows
  them after its next sync.
