; KELSON Super Admin terminal - Windows setup (NSIS 3, zlib license). Built by make-installers.py:
;   makensis -DSRC=<admin-terminal dir> -DOUT=<setup exe> -DVER=1.0.0 installer.nsi
; Installs for this Windows user only (no admin rights) to %LOCALAPPDATA%\KELSON\terminal\app, adds Desktop and
; Start menu icons and an entry in Settings > Apps (uninstall). The first start downloads llama.cpp and Gemma 4 once
; (SHA-256 checked) into %LOCALAPPDATA%\KELSON\terminal; see start-windows.ps1.
Unicode true
SetCompressor /SOLID lzma
RequestExecutionLevel user
!include "MUI2.nsh"

!ifndef VER
  !define VER "1.0.0"
!endif
!define NAME "KELSON Super Admin"
!define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\KELSONSuperAdmin"
!define PS "$SYSDIR\WindowsPowerShell\v1.0\powershell.exe"

Name "${NAME}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\KELSON\terminal\app"
BrandingText "KELSON"
VIProductVersion "${VER}.0"
VIAddVersionKey "ProductName" "${NAME}"
VIAddVersionKey "FileDescription" "KELSON Super Admin terminal setup"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "ProductVersion" "${VER}"
VIAddVersionKey "CompanyName" "KELSON"
VIAddVersionKey "LegalCopyright" "KELSON"

!define MUI_ICON "${SRC}\kelson.ico"
!define MUI_UNICON "${SRC}\kelson.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "KELSON Super Admin terminal"
!define MUI_WELCOMEPAGE_TEXT "This installs the KELSON Super Admin terminal on this computer, for your Windows account only.$\r$\n$\r$\nWith Claude AI off, Gemma 4 answers on this computer and nothing goes online. The first start downloads Gemma 4 once (about 2.9 GB) and checks every file.$\r$\n$\r$\nNeeds Windows 10 or 11 and about 4 GB of free memory.$\r$\n$\r$\nClick Install to continue."
!define MUI_FINISHPAGE_TITLE "KELSON Super Admin is installed"
!define MUI_FINISHPAGE_TEXT "A KELSON Super Admin icon is on your Desktop and in the Start menu.$\r$\n$\r$\nKeep its window open while you work: closing it stops Gemma 4."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Start KELSON Super Admin now"
!define MUI_FINISHPAGE_RUN_FUNCTION StartNow

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function StartNow
  Exec '"${PS}" -NoExit -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\start-windows.ps1"'
FunctionEnd

Section "Install"
  SetOutPath "$INSTDIR"
  File "${SRC}\index.html"
  File "${SRC}\README.txt"
  File "${SRC}\MODEL-LICENSE.txt"
  File "${SRC}\start-windows.ps1"
  File "${SRC}\Start KELSON terminal.bat"
  File "${SRC}\kelson.ico"
  File "${SRC}\manifest.webmanifest"
  File "${SRC}\admin-sw.js"
  File "${SRC}\icon-192.png"
  File "${SRC}\icon-512.png"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\${NAME}.lnk" "${PS}" '-NoExit -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\start-windows.ps1"' "$INSTDIR\kelson.ico" 0 SW_SHOWNORMAL "" "KELSON Super Admin terminal (Gemma 4 on this computer)"
  CreateDirectory "$SMPROGRAMS\KELSON"
  CreateShortcut "$SMPROGRAMS\KELSON\${NAME}.lnk" "${PS}" '-NoExit -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\start-windows.ps1"' "$INSTDIR\kelson.ico" 0 SW_SHOWNORMAL "" "KELSON Super Admin terminal (Gemma 4 on this computer)"
  CreateShortcut "$SMPROGRAMS\KELSON\Uninstall ${NAME}.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\kelson.ico"
  ; kit 1.2.2: the kit window hides itself; this stops Gemma 4 running in the background
  CreateShortcut "$SMPROGRAMS\KELSON\Stop KELSON Gemma 4.lnk" "${PS}" `-NoProfile -WindowStyle Hidden -Command "Get-Process llama-server -ErrorAction SilentlyContinue | Where-Object { $$_.Path -like '*\KELSON\terminal\*' } | Stop-Process -Force"` "$INSTDIR\kelson.ico"
  WriteRegStr HKCU "${UKEY}" "DisplayName" "${NAME} terminal"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UKEY}" "Publisher" "KELSON"
  WriteRegStr HKCU "${UKEY}" "DisplayIcon" "$INSTDIR\kelson.ico"
  WriteRegStr HKCU "${UKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UKEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${UKEY}" "EstimatedSize" 2900000
SectionEnd

Section "Uninstall"
  ; stop Gemma 4 if it is running from this install (only that llama-server, not others)
  nsExec::Exec '"${PS}" -NoProfile -ExecutionPolicy Bypass -Command "Get-Process llama-server -ErrorAction SilentlyContinue | Where-Object { $$_.Path -like \"$LOCALAPPDATA\KELSON\terminal\*\" } | Stop-Process -Force"'
  Delete "$DESKTOP\${NAME}.lnk"
  ; only this kit's own shortcuts: the KELSON desktop app keeps its icons in the same Start menu folder
  Delete "$SMPROGRAMS\KELSON\${NAME}.lnk"
  Delete "$SMPROGRAMS\KELSON\Uninstall ${NAME}.lnk"
  Delete "$SMPROGRAMS\KELSON\Stop KELSON Gemma 4.lnk"
  RMDir "$SMPROGRAMS\KELSON"
  DeleteRegKey HKCU "${UKEY}"
  RMDir /r "$INSTDIR"
  MessageBox MB_YESNO|MB_ICONQUESTION "Also delete the Gemma 4 download (about 2.9 GB)?$\r$\nChoose No to keep it for a later reinstall." IDNO keep
    RMDir /r "$LOCALAPPDATA\KELSON\terminal"
  keep:
  RMDir "$LOCALAPPDATA\KELSON"
SectionEnd
