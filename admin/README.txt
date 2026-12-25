KELSON Super Admin terminal
===========================

Two ways to open it:
1. Online: https://jfsolis51705-source.github.io/kwaderno/admin/ (Claude AI answers; Super Admin sign-in).
2. With Gemma 4 on this computer (works with Claude AI off). Easiest: the one-file installers
   "Install KELSON Super Admin.bat" (Windows) or install-kelson-terminal.sh (Mac/Linux) add a Desktop icon. Or from this folder:
   - Windows: double-click "Start KELSON terminal.bat".
   - Mac or Linux: open a terminal in this folder and run:  sh start.sh
   The first run downloads llama.cpp (release b12826, MIT) and the strongest Gemma 4 (Apache-2.0) this computer's memory
   can run: 31B (18 GB, needs 48 GB+ memory), 26B-A4B (14.6 GB, 24 GB+), E4B (4.6 GB, 10 GB+) or E2B (2.8 GB).
   Windows: Start menu > KELSON > "KELSON with Gemma 4 31B" uses 31B on any computer (slow under 32 GB). Set KELSON_MODEL=31b, 26b, e4b, e2b or auto
   to choose. Each file is checked with SHA-256 at a pinned revision. Then it opens http://127.0.0.1:8080. Gemma 4 only listens on this
   computer; nothing you ask it leaves the computer.

The "Claude AI" button:
   ON  - Claude answers in the terminal, and signed-in phones get receipt and bill photos read online.
   OFF - Gemma 4 on this computer answers in the terminal, and phones read photos with their own on-phone KELSON AI.
   The same switch is in the phone app: Settings -> Super Admin terminal.

Files are kept in: Windows %LOCALAPPDATA%\KELSON\terminal, Mac/Linux ~/.kelson-terminal (delete to remove).
Licenses: llama.cpp MIT (in its download), Gemma 4 Apache-2.0 (see MODEL-LICENSE.txt).
