#!/usr/bin/env python3
"""Build the one-file installers for the KELSON Super Admin terminal (output only; nothing here is committed as a build).

  python3 admin-terminal/make-installers.py <out dir>

Writes:
  kelson-terminal-kit.zip              the kit (terminal page + start scripts + icon + licenses)
  Install KELSON Super Admin.bat       Windows: double-click; installs to %LOCALAPPDATA%\\KELSON\\terminal\\app,
                                       adds Desktop + Start menu shortcuts (and an Uninstall entry), then starts it
  KELSON-Super-Admin-Setup.exe         Windows setup wizard (NSIS, needs `makensis`; built from installer.nsi): per-user,
                                       Desktop + Start menu icons, listed in Settings > Apps with its uninstaller
  install-kelson-terminal.sh           Mac/Linux: `sh install-kelson-terminal.sh`; installs to ~/.kelson-terminal/app,
                                       adds a desktop launcher, then starts it
Each installer carries the kit inside it (base64), so it needs no other download to install. The first start then
downloads llama.cpp and Gemma 4 once (SHA-256 checked) as start.sh / start-windows.ps1 describe.
"""
import shutil, subprocess
import base64, io, os, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = ["index.html", "README.txt", "MODEL-LICENSE.txt", "start.sh", "start-windows.ps1", "Start KELSON terminal.bat", "kelson.ico", "kelson.png",
       "manifest.webmanifest", "admin-sw.js", "icon-192.png", "icon-512.png"]


def kit_zip():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for f in KIT:
            zi = zipfile.ZipInfo("kelson-terminal/" + f, date_time=(2026, 12, 13, 0, 0, 0))
            zi.external_attr = (0o755 if f.endswith(".sh") else 0o644) << 16
            zi.compress_type = zipfile.ZIP_DEFLATED
            z.writestr(zi, open(os.path.join(HERE, f), "rb").read())
    return buf.getvalue()


WIN_PS = r'''
# KELSON Super Admin terminal installer (Windows 10/11). Installs for this Windows user only; no admin rights needed.
$ErrorActionPreference = "Stop"; $ProgressPreference = "SilentlyContinue"
try {
  $self = $env:KELSON_INSTALLER
  $Dir = Join-Path $env:LOCALAPPDATA "KELSON\terminal"; $App = Join-Path $Dir "app"
  Write-Host ""; Write-Host "  KELSON Super Admin terminal - installing..." -ForegroundColor Cyan
  # 1) unpack the kit carried inside this file
  $text = [IO.File]::ReadAllText($self); $mark = "#" + "KITZIP:"; $i = $text.LastIndexOf($mark)
  if ($i -lt 0) { throw "This installer file is damaged. Please download it again." }
  $b64 = ($text.Substring($i + $mark.Length) -replace '[^A-Za-z0-9+/=]', '')
  $tmp = Join-Path $env:TEMP ("kelson-kit-" + [guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Force -Path $tmp | Out-Null
  [IO.File]::WriteAllBytes((Join-Path $tmp "kit.zip"), [Convert]::FromBase64String($b64))
  Expand-Archive -Path (Join-Path $tmp "kit.zip") -DestinationPath $tmp -Force
  if (Test-Path $App) { Remove-Item -Recurse -Force $App }
  New-Item -ItemType Directory -Force -Path $Dir | Out-Null
  Move-Item (Join-Path $tmp "kelson-terminal") $App; Remove-Item -Recurse -Force $tmp
  # 2) the uninstaller (keeps nothing: removes the shortcuts, the app, llama.cpp and the Gemma 4 file)
  $un = @'
$ErrorActionPreference = "SilentlyContinue"
$Dir = Join-Path $env:LOCALAPPDATA "KELSON\terminal"
$a = Read-Host "Remove the KELSON Super Admin terminal and the Gemma 4 download from this computer? (y/n)"
if ($a -notmatch '^[yY]') { exit }
Get-Process llama-server | Where-Object { $_.Path -like "$Dir*" } | Stop-Process -Force
foreach ($p in @([Environment]::GetFolderPath("Desktop"), (Join-Path ([Environment]::GetFolderPath("Programs")) "KELSON"))) {
  Remove-Item (Join-Path $p "KELSON Super Admin.lnk"), (Join-Path $p "Uninstall KELSON Super Admin.lnk") -Force }
Remove-Item (Join-Path ([Environment]::GetFolderPath("Programs")) "KELSON") -Recurse -Force
Remove-Item $Dir -Recurse -Force
Write-Host "Removed."; Start-Sleep 2
'@
  Set-Content -Path (Join-Path $App "uninstall.ps1") -Value $un -Encoding UTF8
  # 3) shortcuts: Desktop + Start menu
  $ws = New-Object -ComObject WScript.Shell; $ps = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
  $menu = Join-Path ([Environment]::GetFolderPath("Programs")) "KELSON"; New-Item -ItemType Directory -Force -Path $menu | Out-Null
  function Link($path, $script, $desc) { $l = $ws.CreateShortcut($path); $l.TargetPath = $ps
    $l.Arguments = "-NoExit -NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $App $script)`""; $l.WorkingDirectory = $App
    $l.IconLocation = (Join-Path $App "kelson.ico"); $l.Description = $desc; $l.Save() }
  Link (Join-Path ([Environment]::GetFolderPath("Desktop")) "KELSON Super Admin.lnk") "start-windows.ps1" "KELSON Super Admin terminal (Gemma 4 on this computer)"
  Link (Join-Path $menu "KELSON Super Admin.lnk") "start-windows.ps1" "KELSON Super Admin terminal (Gemma 4 on this computer)"
  Link (Join-Path $menu "Uninstall KELSON Super Admin.lnk") "uninstall.ps1" "Remove the KELSON Super Admin terminal"
  Write-Host "  Installed. A 'KELSON Super Admin' icon is on your Desktop and in the Start menu." -ForegroundColor Green
  Write-Host "  Starting it now. The first start downloads Gemma 4 once (about 2.9 GB)."; Write-Host ""
  if ($env:KELSON_NO_START -ne "1") { & (Join-Path $App "start-windows.ps1") }
} catch { Write-Host ""; Write-Host ("  Install failed: " + $_.Exception.Message) -ForegroundColor Red }
'''

WIN_BAT_HEAD = (
    "@echo off\r\n"
    "rem KELSON Super Admin terminal - one-click installer for Windows 10/11 (this user only, no admin rights).\r\n"
    "rem It installs to %LOCALAPPDATA%\\KELSON\\terminal, adds Desktop and Start menu icons, and starts the terminal.\r\n"
    "rem The kit is inside this file (after #KITZIP:). Readable: the PowerShell part below is plain text.\r\n"
    "title KELSON Super Admin terminal\r\n"
    "set \"KELSON_INSTALLER=%~f0\"\r\n"
    "powershell -NoProfile -ExecutionPolicy Bypass -Command \"$s=[IO.File]::ReadAllText($env:KELSON_INSTALLER); $a=$s.IndexOf('#'+'PS-BEGIN'); $b=$s.IndexOf('#'+'PS-END'); Invoke-Expression $s.Substring($a, $b-$a)\"\r\n"
    "pause\r\n"
    "exit /b\r\n"
)

SH = r'''#!/bin/sh
# KELSON Super Admin terminal - one-file installer for Mac and Linux (this user only, no admin rights).
# Installs to ~/.kelson-terminal/app, adds a desktop launcher, then starts the terminal (Gemma 4 downloads once, ~2.9 GB).
# The kit is inside this file, after the line "#KITZIP:". Usage: sh install-kelson-terminal.sh
set -eu
DIR=${KELSON_HOME:-"$HOME/.kelson-terminal"}; APP="$DIR/app"; SELF="$0"
echo "KELSON Super Admin terminal - installing..."
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
sed '1,/^#KITZIP:$/d' "$SELF" | base64 -d > "$TMP/kit.zip" 2>/dev/null || sed '1,/^#KITZIP:$/d' "$SELF" | base64 -D > "$TMP/kit.zip"
if command -v unzip >/dev/null 2>&1; then unzip -q "$TMP/kit.zip" -d "$TMP"; else python3 -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])" "$TMP/kit.zip" "$TMP"; fi
mkdir -p "$DIR"; rm -rf "$APP"; mv "$TMP/kelson-terminal" "$APP"; chmod +x "$APP/start.sh"
DESK="$HOME/Desktop"; [ -d "$DESK" ] || DESK=$(xdg-user-dir DESKTOP 2>/dev/null || echo "$HOME")
if [ "$(uname -s)" = Darwin ]; then
  L="$DESK/KELSON Super Admin.command"; printf '#!/bin/sh\nexec sh "%s/start.sh"\n' "$APP" > "$L"; chmod +x "$L"
else
  D="[Desktop Entry]
Type=Application
Name=KELSON Super Admin
Comment=KELSON Super Admin terminal (Gemma 4 on this computer)
Exec=sh \"$APP/start.sh\"
Icon=$APP/kelson.png
Terminal=true
Categories=Office;"
  mkdir -p "$HOME/.local/share/applications"; printf '%s\n' "$D" > "$HOME/.local/share/applications/kelson-super-admin.desktop"
  if [ -d "$DESK" ] && [ "$DESK" != "$HOME" ]; then L="$DESK/kelson-super-admin.desktop"; printf '%s\n' "$D" > "$L"; chmod +x "$L"
    command -v gio >/dev/null 2>&1 && gio set "$L" metadata::trusted true 2>/dev/null || true; fi
fi
printf '#!/bin/sh\n# Removes the KELSON Super Admin terminal, llama.cpp and the Gemma 4 file\nprintf "Remove the KELSON Super Admin terminal and Gemma 4? (y/n) "; read a; case "$a" in y*|Y*) ;; *) exit 0;; esac\nrm -rf "%s" "%s/KELSON Super Admin.command" "%s/kelson-super-admin.desktop" "$HOME/.local/share/applications/kelson-super-admin.desktop"; echo Removed.\n' "$DIR" "$DESK" "$DESK" > "$APP/uninstall.sh"
echo "Installed. A 'KELSON Super Admin' launcher is on your Desktop. To remove it later: sh \"$APP/uninstall.sh\""
[ "${KELSON_NO_START:-}" = 1 ] && exit 0
echo "Starting it now (the first start downloads Gemma 4 once, about 2.9 GB)..."
exec sh "$APP/start.sh"
'''


VER = "1.1.4"  # Windows setup version (Settings > Apps)


def main(out):
    os.makedirs(out, exist_ok=True)
    z = kit_zip()
    open(os.path.join(out, "kelson-terminal-kit.zip"), "wb").write(z)
    b64 = base64.b64encode(z).decode()
    lines = "\n".join(b64[i:i + 76] for i in range(0, len(b64), 76))
    ps = WIN_PS.strip("\n").replace("\n", "\r\n")
    bat = WIN_BAT_HEAD + "#PS-BEGIN\r\n" + ps + "\r\n#PS-END\r\n#KITZIP:\r\n" + lines.replace("\n", "\r\n") + "\r\n"
    open(os.path.join(out, "Install KELSON Super Admin.bat"), "wb").write(bat.encode("utf-8"))
    sh = SH + "exit 0\n#KITZIP:\n" + lines + "\n"
    p = os.path.join(out, "install-kelson-terminal.sh"); open(p, "w").write(sh); os.chmod(p, 0o755)
    exe = os.path.join(out, "KELSON-Super-Admin-Setup.exe")
    if shutil.which("makensis"):
        here = os.path.dirname(os.path.abspath(__file__))
        subprocess.run(["makensis", "-V2", "-DSRC=" + here, "-DOUT=" + os.path.abspath(exe), "-DVER=" + VER,
                        os.path.join(here, "installer.nsi")], check=True)
    else:
        print("makensis (NSIS) not found: skipped the Windows setup .exe")
    print("built", out, len(z), "byte kit")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "dist")
