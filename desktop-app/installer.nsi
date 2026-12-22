; KELSON desktop app - Windows setup (NSIS 3, zlib license). Build: python3 desktop-app/make-installer.py <out dir>
; Owner, 2026-12-23: "i want KELSON to be like desktop icon, desktop mode". Installs for this Windows user only (no admin rights):
; Desktop and Start menu icons "KELSON" (the store app) and "KELSON POS" (the POS terminal, locked to the POS), which open the KELSON web app
; in its own window (app mode: no tabs, no address bar) with Microsoft Edge, or Chrome when Edge is missing. Nothing is downloaded at install;
; the app keeps itself on this computer after the first open (works offline) and updates itself from the site.
Unicode true
SetCompressor /SOLID lzma
RequestExecutionLevel user
!include "MUI2.nsh"
!ifndef VER
  !define VER "1.0.0"
!endif
!ifndef SITE
  !define SITE "https://shop.kelsonstore.workers.dev"
!endif
!ifdef DEMO
  ; KELSON Demo (owner, 2026-12-23: "where is the demo KELSON-Setup.exe"): the Demo web app and Demo POS, amber icons, never mixed with the real store
  !define NAME "KELSON Demo"
  !define POSNAME "KELSON Demo POS"
  !define APPURL "${SITE}/demo/"
  !define POSURL "${SITE}/pos-demo/"
  !define ICO "kelson-demo"
  !define PICO "kelson-demo-pos"
  !define DIRN "demo"
  !define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\KELSONDemoDesktop"
!else
  !define NAME "KELSON"
  !define POSNAME "KELSON POS"
  !define APPURL "${APPURL}"
  !define POSURL "${POSURL}"
  !define ICO "kelson-app"
  !define PICO "kelson-pos"
  !define DIRN "desktop"
  !define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\KELSONDesktop"
!endif

Name "${NAME}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\KELSON\${DIRN}"
BrandingText "KELSON"
VIProductVersion "${VER}.0"
VIAddVersionKey "ProductName" "${NAME}"
VIAddVersionKey "FileDescription" "KELSON desktop app setup"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "ProductVersion" "${VER}"
VIAddVersionKey "CompanyName" "KELSON"
VIAddVersionKey "LegalCopyright" "KELSON"

!define MUI_ICON "${SRC}\${ICO}.ico"
!define MUI_UNICON "${SRC}\${ICO}.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "${NAME} for your computer"
!define MUI_WELCOMEPAGE_TEXT "This puts two icons on your Desktop and in the Start menu, for your Windows account only:$\r$\n$\r$\n  ${NAME}: the store (Home, POS, Stock, Credit, Reports).$\r$\n  ${POSNAME}: the counter screen, locked to the POS.$\r$\n$\r$\nThey open KELSON in its own window, like a program. After the first open it works without internet."
!define MUI_FINISHPAGE_TITLE "${NAME} is installed"
!define MUI_FINISHPAGE_TEXT "${NAME} and ${POSNAME} icons are on your Desktop and in the Start menu.$\r$\n$\r$\nSign in once with your KELSON account; both icons use the same store."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Open ${NAME} now"
!define MUI_FINISHPAGE_RUN_FUNCTION OpenNow

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Var BROWSER

Function FindBrowser
  ; Microsoft Edge is part of Windows 10/11; Chrome when Edge is missing
  ReadRegStr $BROWSER HKLM "SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe" ""
  StrCmp $BROWSER "" 0 found
  ReadRegStr $BROWSER HKCU "SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe" ""
  StrCmp $BROWSER "" 0 found
  IfFileExists "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe" 0 +3
    StrCpy $BROWSER "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe"
    Goto found
  ReadRegStr $BROWSER HKLM "SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" ""
  StrCmp $BROWSER "" 0 found
  ReadRegStr $BROWSER HKCU "SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe" ""
  StrCmp $BROWSER "" 0 found
  MessageBox MB_ICONSTOP "KELSON needs Microsoft Edge or Google Chrome. Please install one of them, then run this setup again."
  Abort
  found:
FunctionEnd

Function OpenNow
  Exec '"$BROWSER" --app=${APPURL}'
FunctionEnd

Section "Install"
  Call FindBrowser
  SetOutPath "$INSTDIR"
  File "${SRC}\${ICO}.ico"
  File "${SRC}\${PICO}.ico"
  File "${SRC}\README.txt"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\${NAME}.lnk" "$BROWSER" "--app=${APPURL}" "$INSTDIR\${ICO}.ico" 0 SW_SHOWMAXIMIZED "" "${NAME}"
  CreateShortcut "$DESKTOP\${POSNAME}.lnk" "$BROWSER" "--app=${POSURL} --start-fullscreen" "$INSTDIR\${PICO}.ico" 0 SW_SHOWMAXIMIZED "" "${POSNAME}"
  CreateDirectory "$SMPROGRAMS\KELSON"
  CreateShortcut "$SMPROGRAMS\KELSON\${NAME}.lnk" "$BROWSER" "--app=${APPURL}" "$INSTDIR\${ICO}.ico" 0 SW_SHOWMAXIMIZED "" "${NAME}"
  CreateShortcut "$SMPROGRAMS\KELSON\${POSNAME}.lnk" "$BROWSER" "--app=${POSURL} --start-fullscreen" "$INSTDIR\${PICO}.ico" 0 SW_SHOWMAXIMIZED "" "${POSNAME}"
  CreateShortcut "$SMPROGRAMS\KELSON\Uninstall ${NAME}.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\${ICO}.ico"
  WriteRegStr HKCU "${UKEY}" "DisplayName" "${NAME} (desktop app)"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UKEY}" "Publisher" "KELSON"
  WriteRegStr HKCU "${UKEY}" "DisplayIcon" "$INSTDIR\${ICO}.ico"
  WriteRegStr HKCU "${UKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UKEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${UKEY}" "EstimatedSize" 120
SectionEnd

Section "Uninstall"
  ; removes the icons only; the store's records stay in the browser on this computer (and in the KELSON account when signed in)
  Delete "$DESKTOP\${NAME}.lnk"
  Delete "$DESKTOP\${POSNAME}.lnk"
  Delete "$SMPROGRAMS\KELSON\${NAME}.lnk"
  Delete "$SMPROGRAMS\KELSON\${POSNAME}.lnk"
  Delete "$SMPROGRAMS\KELSON\Uninstall ${NAME}.lnk"
  RMDir "$SMPROGRAMS\KELSON"
  DeleteRegKey HKCU "${UKEY}"
  RMDir /r "$INSTDIR"
  RMDir "$LOCALAPPDATA\KELSON"
SectionEnd
