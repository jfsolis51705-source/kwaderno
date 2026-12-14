# KELSON Super Admin terminal with Gemma 4 on this computer (Windows 10/11).
# First run downloads, once: llama.cpp (MIT, release b12826) and Gemma 4 E2B (Apache-2.0, about 2.8 GB), both checked
# with SHA-256. Then it starts Gemma 4 on this computer only (127.0.0.1:8080) and opens the terminal in your browser.
# Nothing you ask Gemma 4 leaves this computer. Close this window to stop it.
$ErrorActionPreference = "Stop"; $ProgressPreference = "SilentlyContinue"
Write-Host "KELSON Super Admin kit 1.1.7" -ForegroundColor Cyan
Write-Host "Starting... (checking for updates)"
# keep this script up to date: take the newest copy from KELSON's site (same place as the installer), then run that one
if ($env:KELSON_UPDATED -ne "1") {
  try {
    $tmp = Join-Path $env:TEMP "kelson-start-latest.ps1"
    Invoke-WebRequest -Uri "https://jfsolis51705-source.github.io/kwaderno/admin/start-windows.ps1" -OutFile $tmp -UseBasicParsing -TimeoutSec 15
    $new = [IO.File]::ReadAllText($tmp); $old = [IO.File]::ReadAllText($PSCommandPath)
    if ($new -match "KELSON Super Admin kit" -and $new.Trim() -ne $old.Trim()) {
      Write-Host "Updating the KELSON terminal kit..."; Copy-Item $tmp $PSCommandPath -Force; $env:KELSON_UPDATED = "1"; & $PSCommandPath; exit }
  } catch { }
}
$Tag = "b12826"
$Rev = "2a8538c2e2d4687953a86c422c7c623cfd022880"
$Model = "gemma-4-E2B-it-Q4_0.gguf"
$ModelSha = "8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52"
$ModelSize = 2841481184
$MMFile = "mmproj-gemma-4-E2B-it-Q8_0.gguf"
$MMSha = "042cc2561806cd3b5cb5efb25cab76911e3100c43cc09d854904f921924b1429"
$MMSize = 557368096
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
# the terminal page too (it is served from this folder)
try { $tp = Join-Path $env:TEMP "kelson-index-latest.html"
  Invoke-WebRequest -Uri "https://jfsolis51705-source.github.io/kwaderno/admin/index.html" -OutFile $tp -UseBasicParsing -TimeoutSec 15
  if ((Get-Item $tp).Length -gt 20000 -and [IO.File]::ReadAllText($tp) -match "KELSON Super Admin terminal") { Copy-Item $tp (Join-Path $Here "index.html") -Force } } catch { }
# one copy at a time: a second window only points to the first one (or to the terminal if Gemma 4 already runs)
try { $r = Invoke-WebRequest -Uri "http://127.0.0.1:8080/health" -UseBasicParsing -TimeoutSec 3
  if ($r.StatusCode -eq 200) { Write-Host "Gemma 4 is already running. Opening the terminal..." -ForegroundColor Green; Start-Process "http://127.0.0.1:8080/"; return } } catch { }
$KelsonLock = New-Object System.Threading.Mutex($false, "Local\KELSON-Super-Admin-terminal")
if (-not $KelsonLock.WaitOne(0)) { Write-Host "KELSON is already starting in another window. Keep that window open; you can close this one." -ForegroundColor Yellow; return }
$Dir = Join-Path $env:LOCALAPPDATA "KELSON\terminal"
New-Item -ItemType Directory -Force -Path $Dir | Out-Null
$Suf = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "bin-win-cpu-arm64.zip" } else { "bin-win-cpu-x64.zip" }
function Sha($p) { (Get-FileHash -Algorithm SHA256 -Path $p).Hash.ToLower() }

# 1) llama.cpp, checked against the SHA-256 that GitHub publishes for the release file
$LL = Join-Path $Dir "llama-$Tag"
if (-not (Test-Path (Join-Path $LL ".ok"))) {
  Write-Host "Downloading llama.cpp $Tag..."
  # the pinned release first; llama.cpp deletes old builds (and its builds are pre-releases, so "latest" has none),
  # so else take the newest build that has this computer's file and its published SHA-256
  $H = @{ "User-Agent" = "kelson-terminal"; "Accept" = "application/vnd.github+json" }
  $rels = @(); try { $rels = @(Invoke-RestMethod -Uri "https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/$Tag" -Headers $H) } catch { Write-Host "Build $Tag is gone; using the newest llama.cpp build." }
  try { $rels += @(Invoke-RestMethod -Uri "https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=20" -Headers $H) } catch { }
  $a = $null; $want = $null
  foreach ($r in $rels) { foreach ($x in @($r.assets)) {
    if (-not $a -and $x.name -like "llama-*-$Suf" -and "$($x.digest)" -match '^sha256:([0-9a-f]{64})$') { $a = $x; $want = $Matches[1] } } }
  if (-not $a) { throw "Couldn't find the llama.cpp file and its checksum for this computer (GitHub may be busy: try again in an hour)." }
  Write-Host "llama.cpp file: $($a.name)"
  $zip = Join-Path $Dir "llama.zip"
  curl.exe -fL --retry 3 -o $zip $a.browser_download_url; if ($LASTEXITCODE) { throw "Download failed." }
  if ((Sha $zip) -ne $want) { Remove-Item $zip; throw "llama.cpp file check failed. Please try again." }
  if (Test-Path $LL) { Remove-Item -Recurse -Force $LL }
  Expand-Archive -Path $zip -DestinationPath $LL; Remove-Item $zip; New-Item -ItemType File -Path (Join-Path $LL ".ok") | Out-Null
}
$Server = Get-ChildItem -Path $LL -Recurse -Filter "llama-server.exe" | Select-Object -First 1
if (-not $Server) { throw "llama-server.exe not found in the download." }

# 2) Gemma 4 E2B, checked against KELSON's pinned SHA-256 (same file as the KELSON phone app)
$M = Join-Path $Dir $Model
if (-not (Test-Path $M)) {
  Write-Host "Downloading Gemma 4 (about 2.8 GB, once; it can resume if the connection drops)..."
  curl.exe -fL --retry 5 -C - -o "$M.part" "https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/resolve/$Rev/$Model"; if ($LASTEXITCODE) { throw "Download stopped. Run again to resume." }
  Write-Host "Checking the Gemma 4 file (about a minute)..."
  if ((Get-Item "$M.part").Length -ne $ModelSize -or (Sha "$M.part") -ne $ModelSha) { Remove-Item "$M.part"; throw "Gemma 4 file check failed. Please run again." }
  Move-Item "$M.part" $M
}

# 2b) Gemma 4's vision file (mmproj, pinned like the model), so it can read phone photos
$MM = Join-Path $Dir "gemma-4-E2B-mmproj.gguf"
if (-not (Test-Path $MM)) {
  try {
    Write-Host "Downloading Gemma 4's photo reader (about 560 MB, once)..."
    curl.exe -fL --retry 5 -C - -o "$MM.part" "https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/resolve/$Rev/$MMFile"; if ($LASTEXITCODE) { throw "download stopped" }
    if ((Get-Item "$MM.part").Length -ne $MMSize -or (Sha "$MM.part") -ne $MMSha) { Remove-Item "$MM.part"; throw "file check failed" }
    Move-Item "$MM.part" $MM
  } catch { Write-Host "Couldn't get Gemma 4's photo reader ($($_.Exception.Message)); phone photos won't be read here this time. Run again later." -ForegroundColor Yellow }
}
$Vision = @(); if (Test-Path $MM) { $Vision = @("--mmproj", $MM) }

# 3) start Gemma 4 on this computer only, serving the terminal page from this folder; open the terminal once it is ready
Write-Host ""
Write-Host "Gemma 4 is loading (1-3 minutes on most computers). The KELSON terminal opens by itself when it's ready." -ForegroundColor Cyan
Write-Host "Keep this window open (it can stay minimised). Closing it stops Gemma 4."
$Log = Join-Path $Dir "gemma-server.log"
$args0 = @("-m", "`"$M`"") + ($Vision | ForEach-Object { if ($_ -like "*.gguf") { "`"$_`"" } else { $_ } }) + @("--host", "127.0.0.1", "--port", "8080", "--path", "`"$Here`"", "-c", "8192", "--jinja")
$P = Start-Process -FilePath $Server.FullName -ArgumentList $args0 -NoNewWindow -PassThru -RedirectStandardError $Log
$t0 = Get-Date; $ready = $false
while (-not $P.HasExited) {
  try { $h = Invoke-WebRequest -Uri "http://127.0.0.1:8080/health" -UseBasicParsing -TimeoutSec 3; if ($h.StatusCode -eq 200) { $ready = $true; break } } catch { }
  Write-Host ("`r  loading... {0:N0} s " -f ((Get-Date) - $t0).TotalSeconds) -NoNewline; Start-Sleep 2
}
Write-Host ""
if ($ready) {
  Write-Host "Gemma 4 is ready. Opening the KELSON Super Admin terminal..." -ForegroundColor Green
  Start-Process "http://127.0.0.1:8080/"
  try { Add-Type -Name W -Namespace K -MemberDefinition '[DllImport("kernel32.dll")] public static extern System.IntPtr GetConsoleWindow(); [DllImport("user32.dll")] public static extern bool ShowWindow(System.IntPtr h, int c);'
    [K.W]::ShowWindow([K.W]::GetConsoleWindow(), 6) | Out-Null } catch { }  # minimise this window
  $P.WaitForExit()
}
if ($P.HasExited) { Write-Host "Gemma 4 stopped. The last lines of its log:" -ForegroundColor Red; Get-Content $Log -Tail 15 -ErrorAction SilentlyContinue }
