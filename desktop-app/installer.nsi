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
!define NAME "KELSON"
!define UKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\KELSONDesktop"

Name "${NAME}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\KELSON\desktop"
BrandingText "KELSON"
VIProductVersion "${VER}.0"
VIAddVersionKey "ProductName" "${NAME}"
VIAddVersionKey "FileDescription" "KELSON desktop app setup"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "ProductVersion" "${VER}"
VIAddVersionKey "CompanyName" "KELSON"
VIAddVersionKey "LegalCopyright" "KELSON"

!define MUI_ICON "${SRC}\kelson-app.ico"
!define MUI_UNICON "${SRC}\kelson-app.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "KELSON for your computer"
!define MUI_WELCOMEPAGE_TEXT "This puts two icons on your Desktop and in the Start menu, for your Windows account only:$\r$\n$\r$\n  KELSON: your store (Home, POS, Stock, Credit, Reports).$\r$\n  KELSON POS: the counter screen, locked to the POS.$\r$\n$\r$\nThey open KELSON in its own window, like a program. After the first open it works without internet."
!define MUI_FINISHPAGE_TITLE "KELSON is installed"
!define MUI_FINISHPAGE_TEXT "KELSON and KELSON POS icons are on your Desktop and in the Start menu.$\r$\n$\r$\nSign in once with your KELSON account; both icons use the same store."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Open KELSON now"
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
  Exec '"$BROWSER" --app=${SITE}/app/'
FunctionEnd

Section "Install"
  Call FindBrowser
  SetOutPath "$INSTDIR"
  File "${SRC}\kelson-app.ico"
  File "${SRC}\kelson-pos.ico"
  File "${SRC}\README.txt"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\KELSON.lnk" "$BROWSER" "--app=${SITE}/app/" "$INSTDIR\kelson-app.ico" 0 SW_SHOWMAXIMIZED "" "KELSON: your store"
  CreateShortcut "$DESKTOP\KELSON POS.lnk" "$BROWSER" "--app=${SITE}/pos/ --start-fullscreen" "$INSTDIR\kelson-pos.ico" 0 SW_SHOWMAXIMIZED "" "KELSON POS: the counter screen, locked to the POS"
  CreateDirectory "$SMPROGRAMS\KELSON"
  CreateShortcut "$SMPROGRAMS\KELSON\KELSON.lnk" "$BROWSER" "--app=${SITE}/app/" "$INSTDIR\kelson-app.ico" 0 SW_SHOWMAXIMIZED "" "KELSON: your store"
  CreateShortcut "$SMPROGRAMS\KELSON\KELSON POS.lnk" "$BROWSER" "--app=${SITE}/pos/ --start-fullscreen" "$INSTDIR\kelson-pos.ico" 0 SW_SHOWMAXIMIZED "" "KELSON POS"
  CreateShortcut "$SMPROGRAMS\KELSON\Uninstall KELSON.lnk" "$INSTDIR\Uninstall.exe" "" "$INSTDIR\kelson-app.ico"
  WriteRegStr HKCU "${UKEY}" "DisplayName" "KELSON (desktop app)"
  WriteRegStr HKCU "${UKEY}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UKEY}" "Publisher" "KELSON"
  WriteRegStr HKCU "${UKEY}" "DisplayIcon" "$INSTDIR\kelson-app.ico"
  WriteRegStr HKCU "${UKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UKEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${UKEY}" "EstimatedSize" 120
SectionEnd

Section "Uninstall"
  ; removes the icons only; the store's records stay in the browser on this computer (and in the KELSON account when signed in)
  Delete "$DESKTOP\KELSON.lnk"
  Delete "$DESKTOP\KELSON POS.lnk"
  Delete "$SMPROGRAMS\KELSON\KELSON.lnk"
  Delete "$SMPROGRAMS\KELSON\KELSON POS.lnk"
  Delete "$SMPROGRAMS\KELSON\Uninstall KELSON.lnk"
  RMDir "$SMPROGRAMS\KELSON"
  DeleteRegKey HKCU "${UKEY}"
  RMDir /r "$INSTDIR"
  RMDir "$LOCALAPPDATA\KELSON"
SectionEnd
