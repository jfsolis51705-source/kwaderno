KELSON Super Admin terminal
===========================

Two ways to open it:
1. Online: https://jfsolis51705-source.github.io/kwaderno/admin/ (Claude AI answers; Super Admin sign-in).
2. With Gemma 4 on this computer (works with Claude AI off). Easiest: the one-file installers
   "Install KELSON Super Admin.bat" (Windows) or install-kelson-terminal.sh (Mac/Linux) add a Desktop icon. Or from this folder:
   - Windows: double-click "Start KELSON terminal.bat".
   - Mac or Linux: open a terminal in this folder and run:  sh start.sh
   The first run downloads llama.cpp (release b12826, MIT) and Gemma 4 E2B (Apache-2.0, about 2.8 GB) once, and checks
   both with SHA-256. Then it opens http://127.0.0.1:8080. Needs about 4 GB of free memory. Gemma 4 only listens on this
   computer; nothing you ask it leaves the computer.

The "Claude AI" button:
   ON  - Claude answers in the terminal, and signed-in phones get receipt and bill photos read online.
   OFF - Gemma 4 on this computer answers in the terminal, and phones read photos with their own on-phone KELSON AI.
   The same switch is in the phone app: Settings -> Super Admin terminal.

Files are kept in: Windows %LOCALAPPDATA%\KELSON\terminal, Mac/Linux ~/.kelson-terminal (delete to remove).
Licenses: llama.cpp MIT (in its download), Gemma 4 Apache-2.0 (see MODEL-LICENSE.txt).

Phone photos read on this computer:
   While this terminal is open (signed in as Super Admin) and Gemma 4 runs here, signed-in phones' photos are sent here,
   Gemma 4 reads them, and only the text goes back to the phone. The photo is wiped from KELSON's hub as soon as it is
   read. "Pause" in the "Phone photos read on this computer" panel stops it. Needs Gemma 4's photo reader file (mmproj),
   which the start script downloads once (SHA-256 checked); older kits: run the installer again.
