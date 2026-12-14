# MVP test: what works and what doesn't

The checklist (`data/mvptest/checklist.json`) follows the KELSON App Tour, step by step.

- **You** test each item on a phone or desktop and mark it ✅ Works, 🐞 Bug or ⚠️ Problem, with a note, in
  KELSON → 🛡 Super Admin → 🧪 MVP test. Marks are saved in the app's `admin/mvptest` record (Super Admin only).
- **The engines** run `harness/run.sh` once a day: it builds test copies of `demo/kwaderno-mvp.html`, runs each
  item's automatic suites in a headless browser and prints `suite pass|fail|error|timeout`.
- `report.py` turns that into per-item results and one update line. The daily run writes it to the app
  (`admin/mvptest`) and to the Mobius system (`mobius/mvptest`), keeping your marks.
- When you mark a bug that the engines passed, the next daily run reads your note, adds a test for it and tries a fix.
- Both pages show what changed while you were away the next time you open them, with 🔊 to hear it.

Limits: items marked "humanOnly" (camera, fingerprint, closed-app reminders, airplane mode) need a real phone.
A failed suite can be an outdated test, so each failure is checked before it is called a bug.
The harness data is made up or anonymised: no real store names, owners, phone numbers or GPS.
