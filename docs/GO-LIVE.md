# KELSON: going live, step by step

Your guide is **Mobius System · Kiko**, in the **Go live** tab: tick each step there, tap **Guide me** and JARVIS reads the next step aloud. Ask JARVIS anything, for example "how do I go live?" or "where is the Super Admin link?".

## Links

- **Super Admin (live, syncs with the downloadable app):** https://jfsolis51705-source.github.io/kwaderno/app/ · Open, make any store name, then Settings → Sign in with your Super Admin email → tap Admin.
- **Android app (KELSON 1.2):** The KELSON.apk file sent in chat. It updates itself after this install.
- **Old online demo with sample stores (separate, does not sync with the download):** https://claude.ai/artifact/8JVsaCApj6gs8P2kSzpASY · Good for showing the sample stores. Not for real stores.
- **KELSON server dashboard (accounts, passwords, wake-up):** https://supabase.com/dashboard/project/njzuhthfvlaapzgzosbu · Authentication → Users to reset a password. Restore the project if it went to sleep.


## A. Before you start (once)

- [ ] **A1. Install KELSON 1.2 on your Android phone** (You). Tap the KELSON.apk file and choose Install. It goes over the old app and keeps your data. From now on it updates itself.
- [ ] **A2. Know your Super Admin password** (You). Your Super Admin email already has an account on the server. If you forgot the password: server dashboard → Authentication → Users → your email → Send password recovery, or set a new one.
- [ ] **A3. Save the signing key** (You + build assistant). Ask for the signing key file and keep it in your Google Drive. Without it, a future APK can't install over the old one and stores would lose their data.

## B. Demo test (made-up stores)

- [ ] **B1. Phone: make a demo store** (You). Open KELSON (let it update first: green bar or close and reopen). Make "Demo Store 1" and add 2 or 3 products.
- [ ] **B2. Phone: create a demo account** (You). Settings → KELSON account and sync → Create account. Use a test email like yourname+demo1@gmail.com and a password of 8+ characters.
- [ ] **B3. Phone: turn on sharing** (You). Settings → Privacy and my data → turn on level 1 or level 2, so Super Admin has something to show.
- [ ] **B4. Computer: sign in as Super Admin** (You). Open the Super Admin link in Chrome, make any store name, then Settings → Sign in with your Super Admin email and password.
- [ ] **B5. Computer: check the store appears** (You). Tap Admin. "Demo Store 1" should be in All stores. If not, tap Sync now on both devices and wait a minute.
- [ ] **B6. Offline test** (You). On the phone: airplane mode on, make a sale, airplane mode off. Within about a minute Super Admin shows the new numbers.
- [ ] **B7. Lost-phone test** (You). Phone: Settings → Back up now. Then in a private Chrome tab open the install link, tap Sign in on the first screen with the demo account. The store should come back.
- [ ] **B8. Report the result** (You). Send a screenshot of Settings → KELSON account and sync (the Status line), and the list of demo emails used, so the demo accounts can be deleted.

## C. Must-dos before real stores

- [ ] **C1. Privacy Notice mentions accounts and the encrypted backup** (Build assistant). Required by the Data Privacy Act (RA 10173) before stores sign up: what the account email is for, that the backup is encrypted with the owner's password, and that KELSON cannot read it.
- [ ] **C2. Password reset by Super Admin code** (Build assistant). So a store that forgets its password is not stuck. Super Admin gives a one-time code, like the PIN reset. The old backup cannot be opened with a new password.
- [ ] **C3. Delete the demo accounts** (Build assistant). After your demo test, the test accounts and their data are removed from the server, so the pilot starts clean.
- [ ] **C4. Signing key saved** (You). Confirm the key file is in your Google Drive (step a3).

## D. Pilot: 2 or 3 friendly stores

- [ ] **D1. Install on the store's phone** (You). Send the APK file (or the install link). Allow the camera when asked.
- [ ] **D2. Owner sets up the store** (Store owner). Store name and area, then the owner reads the Privacy Notice and ticks I agree. Do not tick it for them.
- [ ] **D3. Owner creates their own account** (Store owner). Their own email and their own password. You never keep their password: it is also the key to their backup.
- [ ] **D4. Owner chooses what to share** (Store owner). Settings → Privacy and my data. Explain levels 1 and 2; the choice is theirs. Basic (store name, area, counts) is always sent.
- [ ] **D5. First week of use** (Store owner). Handwriting sample for the logbook, products by barcode scan (photos come by themselves), then daily selling.
- [ ] **D6. Check Super Admin every day** (You). All stores: last active, products, low stock. Problem reports: answer them. Look for a store that stopped syncing.

## E. Grow

- [ ] **E1. After one clean week, add more stores** (You). Expand in small groups. Fix what the first stores found before adding many.
- [ ] **E2. Watch the free plan** (You). Free server: 500 MB database (about 100 to 300 stores with backups) and it sleeps after a week with no activity. Pay $25 a month past 20 to 30 stores or once stores rely on it daily.
- [ ] **E3. If the server went to sleep** (You). Server dashboard → Restore project. Stores keep working offline meanwhile; sync waits.

## If something goes wrong

- **Status says Sign in again:** The sign-in expired or the password changed. Tap Sign in in Settings.
- **Status says Not synced:** Check the internet, then Sync now. If it stays, send a screenshot.
- **A store is missing in Super Admin:** That store must create an account and sync once. Check its Settings status.
- **Forgot password:** Until the reset code is built: server dashboard → Authentication → Users. The old backup can't be opened with a new password; the phone's data is unaffected.
- **Server not answering:** It may be asleep. Server dashboard → Restore project, wait a few minutes.

Never write passwords, keys or store owners' details in this file or in chat. The repository is public.
