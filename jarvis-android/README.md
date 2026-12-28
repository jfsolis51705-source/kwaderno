# J.A.R.V.I.S. for Android (phone + Android Auto)

KIKO's private assistant as a real Android app. It does what the web console can't:

| What | How |
|---|---|
| Talks back in a calm British voice | Phone's own text-to-speech, picks the best en-GB male voice; ⚙ → Voice to try others |
| Doesn't sound like a recording | Random original lines for greetings, wake replies, "done", "nothing new" (`Lines.java`) |
| "Hey JARVIS" that keeps working | 👂 Hands-free runs as a foreground service: works with the screen off or other apps open |
| Reads SMS, WhatsApp, Messenger, email, all alerts **when you ask** | Notification access (`JarvisListener`); nothing is saved or uploaded |
| Tells you when something arrives (optional) | ⚙ → "Tell me out loud when a message or email arrives" |
| Replies by voice | "reply to Ana saying on my way" presses the app's own reply button |
| Car screen (Xpander, Android Auto) | JARVIS shows up as a messaging app; Car mode copies email and other alerts into the JARVIS chat; reply by voice to ask JARVIS anything |
| Thinks with Claude | Your own Anthropic API key, kept only on the phone |
| Waze first | "navigate to SM North" opens **Waze** (say "with Google Maps" for Maps) |
| JARVIS reads the turns | Waze / Google Maps instructions read aloud in JARVIS's voice when the instruction changes (⚙ to turn off; mute the Waze voice so you don't hear both) |
| Traffic / ETA | "how's traffic", "ETA", "how long": read from the running Waze or Maps route |
| City and barangay calls | In Car mode: "Now entering Quezon City… Barangay Bagumbayan." A different random line each time, no repeats until all have been used |
| Apps, time, location | "open Spotify", "what time is it", "where am I" |

## Voice commands
- "read my messages" · "read my emails" · "read my notifications" · "read it"
- "reply to Ana saying I'm on my way" · "reply ok see you later" (newest message)
- "navigate to …" / "take me to … using Waze" · "open Grab Driver" · "call 0917…"
- "how's traffic" · "ETA" · "where am I" / "anong barangay"
- "car mode on" / "car mode off" · "announce on" / "announce off" · "stop" · "forget" (new conversation)
- Anything else goes to Claude. Taglish works ("basahin mo mga mensahe ko", "anong oras na").

## Get the APK
1. Open the pull request → **Checks** → *JARVIS Android APK* → **Artifacts** → download **JARVIS-apk** (a zip with `JARVIS.apk`).
2. Copy it to the phone, open it, allow "Install unknown apps" for your file manager or browser.
   - The test build is signed with a fresh key each run, so to update, uninstall the old JARVIS first.

## First-time setup on the phone
1. Open J.A.R.V.I.S. → allow **Microphone** and **Notifications**.
2. Tap the yellow banner → turn on **Notification access** for J.A.R.V.I.S. (Android warns that it can read notifications; that's exactly what lets it read your messages).
3. ⚙ → paste your **Claude API key** (console.anthropic.com → API keys) → Save.
4. ⚙ → **Voice** → tap until you like the voice. Best: install "Speech Services by Google" and download the *English (UK)* voices in phone Settings → Text-to-speech.
5. Optional: phone Settings → Apps → Default apps → **Digital assistant app** → J.A.R.V.I.S., so a long-press of Home opens him.
6. Xiaomi / Redmi / POCO (HyperOS): Settings → Apps → J.A.R.V.I.S. → **Autostart on** and Battery → **No restrictions**, or hands-free gets killed.

## On the Xpander screen (Android Auto)
Android Auto only shows Play Store apps unless you unlock developer mode once:
1. Phone: Settings → Apps → Android Auto → *Additional settings in the app* (or open Android Auto settings).
2. Tap **Version** 10 times → OK to enable developer settings.
3. ⋮ menu → **Developer settings** → turn on **Unknown sources**.
4. Back in Android Auto settings → **Customise launcher**: make sure J.A.R.V.I.S. is ticked. Under **Messaging** turn on *Show message notifications*.
5. Plug in / connect to the car. In J.A.R.V.I.S. tap **🚗 Car mode** (or say "car mode on") and allow **Location** (needed for the city and barangay calls).
6. In Waze: Settings → Voice & sound → **Sound off** (or alerts only), so JARVIS is the one reading the turns.

In the car:
- WhatsApp, Messenger, SMS and Telegram: Android Auto already reads these itself, so JARVIS doesn't copy them (no double alerts).
- Gmail, Grab Driver, bank and other alerts arrive as messages from **J.A.R.V.I.S.**; Android Auto reads them aloud.
- To talk to JARVIS while driving: tap the J.A.R.V.I.S. message → **Reply** → speak. His answer comes back as the next message and is read aloud.
- Gemini stays as the car's built-in assistant ("Hey Google"); JARVIS sits beside it.

## What Waze and Maps allow (honest limits)
- Waze has no public feed for other apps. JARVIS reads the **text** Waze/Maps put in their navigation notification: the next turn, street, distance and ETA.
- **Lane arrows are pictures**, not text, so JARVIS can't read lane guidance. Keep the Waze screen up on the car display for lanes.
- Traffic comes from the ETA Waze shows. A detailed traffic report (jams and accidents ahead) would need Google's paid Routes API; ask if you want it added.
- Barangay names come from Android's address lookup. Some areas only return the city, so JARVIS stays quiet there rather than guess.

## iPhone, desktop
- **iPhone**: Apple doesn't let any app read other apps' notifications, and CarPlay only takes approved apps, so this app is Android-only. On an iPhone, JARVIS can be a Siri Shortcut ("Hey Siri, JARVIS" → Dictate text → *Get contents of URL* to the Claude API → *Speak text*), or the Mobius console.
- **Desktop**: use the Mobius console in Chrome or Edge (⋮ → Cast, save and share → Install page as app).

## Privacy
- Notifications stay in memory on the phone (last 80) and disappear on restart. Nothing is uploaded, except text you send to Claude when you ask it something.
- The API key is stored in the app's private storage; `allowBackup` is off.

## Build it yourself
`SDK=… KS=… KSPASS=… OUT=… sh jarvis-android/build.sh` (same plain-SDK approach as `android-app/build.sh`; no Gradle, no extra libraries, min Android 9).
