# KELSON Super Admin terminal with Gemma 4 on this computer (Windows 10/11).
# First run downloads, once: llama.cpp (MIT, release b12826) and Gemma 4 E2B (Apache-2.0, about 2.8 GB), both checked
# with SHA-256. Then it starts Gemma 4 on this computer only (127.0.0.1:8080) and opens the terminal in your browser.
# Nothing you ask Gemma 4 leaves this computer. Close this window to stop it.
$ErrorActionPreference = "Stop"; $ProgressPreference = "SilentlyContinue"
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }
Write-Host "KELSON Super Admin kit 1.2.5" -ForegroundColor Cyan
Write-Host "Starting... (checking for updates)"
# keep this script up to date: take the newest copy from KELSON's site (same place as the installer), then run that one
if ($env:KELSON_UPDATED -ne "1") {
  try {
    $tmp = Join-Path $env:TEMP "kelson-start-latest.ps1"
    Invoke-WebRequest -Uri ("https://jfsolis51705-source.github.io/kwaderno/admin/start-windows.ps1?t=" + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()) -OutFile $tmp -UseBasicParsing -TimeoutSec 15
    $new = [IO.File]::ReadAllText($tmp); $old = [IO.File]::ReadAllText($PSCommandPath)
    if ($new -match "KELSON Super Admin kit" -and $new.Trim() -ne $old.Trim()) {
      Write-Host "Updating the KELSON terminal kit..."; Copy-Item $tmp $PSCommandPath -Force; $env:KELSON_UPDATED = "1"; & $PSCommandPath; exit }
  } catch { }
}
# 1.2.0: full power: 16K memory with 10 GB+, 32K with 32 GB+ (8K below) for long Talk conversations and thinking.
# 1.1.9: picks the strongest Gemma 4 your memory allows (26B-A4B / E4B / E2B, like the Mac/Linux kit), with its matching vision file.
# 1.1.8: KELSON opens in its own app window (no address bar), with a loading screen until Gemma 4 is ready; this window minimises
function Hide-KelsonConsole { try { Add-Type -Name W -Namespace K -MemberDefinition '[DllImport("kernel32.dll")] public static extern System.IntPtr GetConsoleWindow(); [DllImport("user32.dll")] public static extern bool ShowWindow(System.IntPtr h, int c);' -ErrorAction SilentlyContinue
    [K.W]::ShowWindow([K.W]::GetConsoleWindow(), 0) | Out-Null } catch { } }
# 1.2.2 (owner, 2026-12-23: "do we need to open this all the time"): this window is hidden once the terminal is open; Gemma 4 keeps
# running in the background. Stop it with Start menu > KELSON > Stop KELSON Gemma 4. It shows again only if Gemma 4 stops by itself.
function Show-KelsonConsole { try { [K.W]::ShowWindow([K.W]::GetConsoleWindow(), 9) | Out-Null } catch { } }
function Open-Kelson([string]$Url) {
  $cands = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe")
  $b = $cands | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  if ($b) { Start-Process -FilePath $b -ArgumentList @("--app=$Url", "--window-size=1360,900") } else { Start-Process $Url } }
$Tag = "b12826"
# the strongest Gemma 4 this computer's memory runs well (KELSON_MODEL=26b|e4b|e2b chooses it); each with its matching photo/voice file
$MemGB = 0; try { $MemGB = [int]((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB) } catch { }
# 1.2.5 (owner, 2026-12-25: "use Gemma 4 31B to my desktop super admin terminal"): 31B is picked by itself with 48 GB+ memory, or by
# Start menu > KELSON > "KELSON with Gemma 4 31B" (remembered in model.txt; "KELSON Gemma 4 - pick by memory" goes back).
$KDir = Join-Path $env:LOCALAPPDATA "KELSON\terminal"; New-Item -ItemType Directory -Force -Path $KDir | Out-Null
$Pick = "$env:KELSON_MODEL"
if ($Pick -in @("31b", "26b", "e4b", "e2b")) { Set-Content -Path (Join-Path $KDir "model.txt") -Value $Pick -Encoding ASCII }
elseif ($Pick -eq "auto") { Remove-Item (Join-Path $KDir "model.txt") -ErrorAction SilentlyContinue; $Pick = "" } else { $Pick = "" }
if (-not $Pick) { try { $Pick = ((Get-Content (Join-Path $KDir "model.txt") -ErrorAction Stop) -join "").Trim() } catch { } }
if ($Pick -notin @("31b", "26b", "e4b", "e2b")) { $Pick = if ($MemGB -ge 48) { "31b" } elseif ($MemGB -ge 24) { "26b" } elseif ($MemGB -ge 10) { "e4b" } else { "e2b" } }
if ($Pick -eq "31b" -and $MemGB -lt 32) { Write-Host "Note: Gemma 4 31B needs about 32 GB of memory or more; this computer has $MemGB GB, so it may be very slow or not start. Start menu > KELSON > 'KELSON Gemma 4 - pick by memory' goes back." -ForegroundColor Yellow }
switch ($Pick) {
  "31b" { $Repo = "gemma-4-31B-it-GGUF"; $Rev = "f39d380138390ea246513ff0f087352f3cfc3a1b"; $Model = "gemma-4-31B-it-Q4_0.gguf"
          $ModelSha = "031dc1c5fa9c5a0abbf3c39c5173fb2af65f5ac2dc2a090268561d3c72dcd834"; $ModelSize = 17992313088; $MName = "Gemma 4 31B (18 GB)"
          $MMFile = "mmproj-gemma-4-31B-it-Q8_0.gguf"; $MMSha = "8872f1dd7ba6a750a039c04b45812511f4ecf004e229420cea58c8049a970fb6"; $MMSize = 809541728 }
  "26b" { $Repo = "gemma-4-26B-A4B-it-GGUF"; $Rev = "1ca99aae748b4b01f609fa51eb23682ee5f00b85"; $Model = "gemma-4-26B-A4B-it-Q4_0.gguf"
          $ModelSha = "d208665ab1cd3a69f7a9a4bc59430e8448c8093d9b06334f566ac59d6d504a03"; $ModelSize = 14618145824; $MName = "Gemma 4 26B-A4B (14.6 GB)"
          $MMFile = "mmproj-gemma-4-26B-A4B-it-Q8_0.gguf"; $MMSha = "cc4e855736da450bf1e162d8cccfe0ad685727d0c9e04ef7dd8d884f3121039b"; $MMSize = 806408320 }
  "e4b" { $Repo = "gemma-4-E4B-it-GGUF"; $Rev = "8903cb408c7df39cde2ed15fac397e6d7be92951"; $Model = "gemma-4-E4B-it-Q4_0.gguf"
          $ModelSha = "a555b900214b477d8880e7832e0b8925e139b0159640036b09fe472b6f2097f2"; $ModelSize = 4590807392; $MName = "Gemma 4 E4B (4.6 GB)"
          $MMFile = "mmproj-gemma-4-E4B-it-Q8_0.gguf"; $MMSha = "9257f21a0f5358204b4a612cff83fad2e56412f4f607f0049331ce60c0cf9d34"; $MMSize = 559874848 }
  default { $Repo = "gemma-4-E2B-it-GGUF"; $Rev = "2a8538c2e2d4687953a86c422c7c623cfd022880"; $Model = "gemma-4-E2B-it-Q4_0.gguf"
          $ModelSha = "8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52"; $ModelSize = 2841481184; $MName = "Gemma 4 E2B (2.8 GB)"
          $MMFile = "mmproj-gemma-4-E2B-it-Q8_0.gguf"; $MMSha = "042cc2561806cd3b5cb5efb25cab76911e3100c43cc09d854904f921924b1429"; $MMSize = 557368096 } }
Write-Host "This computer has about $MemGB GB of memory: using $MName."
# 1.2.3 (owner, 2026-12-23: "do we need to open all the time"): once everything is downloaded, hide this window straight away;
# the KELSON loading window shows the progress. It stays visible only for the first-time downloads, and shows again on any error.
if ((Test-Path (Join-Path $env:LOCALAPPDATA "KELSON\terminal\llama-$Tag\.ok")) -and (Test-Path (Join-Path $env:LOCALAPPDATA "KELSON\terminal\$Model"))) { Hide-KelsonConsole }
trap { Show-KelsonConsole; Write-Host "KELSON stopped: $_" -ForegroundColor Red; break }
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
# the terminal page too (it is served from this folder)
try { $tp = Join-Path $env:TEMP "kelson-index-latest.html"
  # 1.2.1: "?t=" skips the site's ~10-minute web cache (owner, 2026-12-23: a new page was missing after reopening); GitHub's raw copy is the backup
  $got = $false; $t = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  foreach ($u in @("https://jfsolis51705-source.github.io/kwaderno/admin/index.html?t=$t", "https://raw.githubusercontent.com/jfsolis51705-source/kwaderno/gh-pages/admin/index.html?t=$t")) {
    if ($got) { break }
    try { Invoke-WebRequest -Uri $u -OutFile $tp -UseBasicParsing -TimeoutSec 15
      if ((Get-Item $tp).Length -gt 20000 -and [IO.File]::ReadAllText($tp) -match "KELSON Super Admin terminal") { Copy-Item $tp (Join-Path $Here "index.html") -Force; $got = $true } } catch { } }
  # the icons too (1.2.2: KELSON Super Admin shield instead of the old scanner picture)
  foreach ($f in @("icon-192.png", "icon-512.png", "kelson.ico")) { try { $fp = Join-Path $env:TEMP "kelson-$f"
    Invoke-WebRequest -Uri "https://jfsolis51705-source.github.io/kwaderno/admin/$f`?t=$t" -OutFile $fp -UseBasicParsing -TimeoutSec 15
    if ((Get-Item $fp).Length -gt 500) { Copy-Item $fp (Join-Path $Here $f) -Force } } catch { } }
  if ($got) { Write-Host "Terminal page: newest version." } else { Write-Host "Terminal page: could not reach the site, using the saved copy." -ForegroundColor Yellow } } catch { }
# Start menu > KELSON > "Stop KELSON Gemma 4" (made once): stops the background Gemma 4 of this kit only
try { $sm = Join-Path ([Environment]::GetFolderPath("Programs")) "KELSON"; $lnk = Join-Path $sm "Stop KELSON Gemma 4.lnk"
  if (-not (Test-Path $lnk)) { New-Item -ItemType Directory -Force -Path $sm | Out-Null; $ws = New-Object -ComObject WScript.Shell; $l = $ws.CreateShortcut($lnk)
    $l.TargetPath = (Get-Command powershell.exe).Source
    $l.Arguments = '-NoProfile -WindowStyle Hidden -Command "Get-Process llama-server -ErrorAction SilentlyContinue | Where-Object { $_.Path -like ''*\KELSON\terminal\*'' } | Stop-Process -Force"'
    $l.IconLocation = (Join-Path $Here "kelson.ico"); $l.Description = "Stop Gemma 4 running in the background for the KELSON Super Admin terminal"; $l.Save() } } catch { }
# Start menu > KELSON > "KELSON with Gemma 4 31B" and "KELSON Gemma 4 - pick by memory" (made once)
try { $sm = Join-Path ([Environment]::GetFolderPath("Programs")) "KELSON"; New-Item -ItemType Directory -Force -Path $sm | Out-Null; $ws = New-Object -ComObject WScript.Shell
  foreach ($pair in @(@("KELSON with Gemma 4 31B", "31b"), @("KELSON Gemma 4 - pick by memory", "auto"))) { $lnk = Join-Path $sm ($pair[0] + ".lnk")
    if (-not (Test-Path $lnk)) { $l = $ws.CreateShortcut($lnk); $l.TargetPath = (Get-Command powershell.exe).Source
      $l.Arguments = '-NoProfile -ExecutionPolicy Bypass -Command "Get-Process llama-server -ErrorAction SilentlyContinue | Where-Object { $_.Path -like ''*\KELSON\terminal\*'' } | Stop-Process -Force; $env:KELSON_MODEL=''' + $pair[1] + '''; & ''' + $PSCommandPath + '''"'
      $l.IconLocation = (Join-Path $Here "kelson.ico"); $l.Description = "Start the KELSON Super Admin terminal with this Gemma 4 choice"; $l.Save() } } } catch { }
# one copy at a time: a second window only points to the first one (or to the terminal if Gemma 4 already runs)
try { $r = Invoke-WebRequest -Uri "http://127.0.0.1:8080/health" -UseBasicParsing -TimeoutSec 3
  if ($r.StatusCode -eq 200) { Write-Host "Gemma 4 is already running. Opening the terminal..." -ForegroundColor Green; Open-Kelson "http://127.0.0.1:8080/"; Hide-KelsonConsole; return } } catch { }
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

# 2) Gemma 4, checked against KELSON's pinned SHA-256 (same file as the KELSON phone app)
$M = Join-Path $Dir $Model
if (-not (Test-Path $M)) {
  Write-Host "Downloading $MName (once; it can resume if the connection drops)..."
  curl.exe -fL --retry 5 -C - -o "$M.part" "https://huggingface.co/ggml-org/$Repo/resolve/$Rev/$Model"; if ($LASTEXITCODE) { throw "Download stopped. Run again to resume." }
  Write-Host "Checking the Gemma 4 file (about a minute)..."
  if ((Get-Item "$M.part").Length -ne $ModelSize -or (Sha "$M.part") -ne $ModelSha) { Remove-Item "$M.part"; throw "Gemma 4 file check failed. Please run again." }
  Move-Item "$M.part" $M
}

# 2b) Gemma 4's vision file (mmproj, pinned like the model), so it can read phone photos
$MM = Join-Path $Dir $(if ($MMFile -like "*E2B*") { "gemma-4-E2B-mmproj.gguf" } else { $MMFile })  # E2B keeps its old name, so installed kits reuse it
if (-not (Test-Path $MM)) {
  try {
    Write-Host "Downloading Gemma 4's photo and voice reader (about $([int]($MMSize / 1MB)) MB, once)..."
    curl.exe -fL --retry 5 -C - -o "$MM.part" "https://huggingface.co/ggml-org/$Repo/resolve/$Rev/$MMFile"; if ($LASTEXITCODE) { throw "download stopped" }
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
# E2B and E4B (small, a light memory cache) get 32K at 8 GB+ and 64K at 16 GB+; 31B (dense, a heavy cache) 16K, 32K with 64 GB+
$Ctx = if ($Pick -in @("e2b", "e4b")) { if ($MemGB -ge 16) { "65536" } elseif ($MemGB -ge 8) { "32768" } else { "16384" } } elseif ($Pick -eq "31b") { if ($MemGB -ge 64) { "32768" } else { "16384" } } elseif ($MemGB -ge 32) { "32768" } elseif ($MemGB -ge 10) { "16384" } else { "8192" }
$args0 = @("-m", "`"$M`"") + ($Vision | ForEach-Object { if ($_ -like "*.gguf") { "`"$_`"" } else { $_ } }) + @("--host", "127.0.0.1", "--port", "8080", "--path", "`"$Here`"", "-c", $Ctx, "--jinja")
# 1.2.4 (owner, 2026-12-23: "where i can see it, its not in the terminal"): the terminal's "Stop Gemma 4" button. A one-time key goes
# into kit.json (served only to the terminal page itself); the page calls http://localhost:8091/stop with it.
$Tok = -join ((1..32) | ForEach-Object { "{0:x}" -f (Get-Random -Maximum 16) })
try { Set-Content -Path (Join-Path $Here "kit.json") -Value ('{"stop":"http://localhost:8091/stop","token":"' + $Tok + '"}') -Encoding ASCII } catch { }
$P = Start-Process -FilePath $Server.FullName -ArgumentList $args0 -NoNewWindow -PassThru -RedirectStandardError $Log
# the loading screen: a small local page that waits for Gemma 4, then becomes the terminal (it only talks to 127.0.0.1)
$Load = Join-Path $Dir "loading.html"
try { $ico = "file:///" + ((Join-Path $Here "icon-192.png") -replace "\\", "/")
  @"
<!doctype html><html><head><meta charset="utf-8"><title>KELSON Super Admin</title><link rel="icon" href="$ico"><style>
html,body{height:100%;margin:0;background:#0b1117;color:#e6edf3;font:15px/1.5 system-ui,Segoe UI,sans-serif}
.c{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;padding:0 16px}
img{width:96px;height:96px;border-radius:20px}h1{margin:0;font-size:22px;letter-spacing:.06em}.m{color:#8b98a5;font-size:13px}
.bar{width:260px;height:6px;border-radius:3px;background:#1b2630;overflow:hidden}.bar i{display:block;height:100%;width:40%;background:#2dd4b0;border-radius:3px;animation:s 1.4s ease-in-out infinite}
@keyframes s{0%{margin-left:-40%}100%{margin-left:100%}}@media (prefers-reduced-motion:reduce){.bar i{animation:none;width:100%}}
</style></head><body><div class="c"><img src="$ico" alt=""><h1>KELSON &#9656; SUPER ADMIN</h1><div class="bar"><i></i></div>
<div id="t">Gemma 4 is loading&hellip; <span id="s">0</span> s</div><div class="m">Usually 1&ndash;3 minutes. Nothing you ask Gemma 4 leaves this computer.</div></div>
<script>const t0=Date.now();setInterval(()=>{document.getElementById("s").textContent=Math.round((Date.now()-t0)/1000)},1000);
(function w(){const i=new Image();i.onload=()=>location.replace("http://127.0.0.1:8080/");i.onerror=()=>setTimeout(w,1500);i.src="http://127.0.0.1:8080/icon-192.png?t="+Date.now()})();</script></body></html>
"@ | Set-Content -Path $Load -Encoding UTF8
  Open-Kelson ("file:///" + ($Load -replace "\\", "/")); $KelsonWin = $true; Hide-KelsonConsole } catch { $KelsonWin = $false }
$t0 = Get-Date; $ready = $false
while (-not $P.HasExited) {
  try { $h = Invoke-WebRequest -Uri "http://127.0.0.1:8080/health" -UseBasicParsing -TimeoutSec 3; if ($h.StatusCode -eq 200) { $ready = $true; break } } catch { }
  Write-Host ("`r  loading... {0:N0} s " -f ((Get-Date) - $t0).TotalSeconds) -NoNewline; Start-Sleep 2
}
Write-Host ""
if ($ready) {
  Write-Host "Gemma 4 is ready. The KELSON Super Admin terminal is open." -ForegroundColor Green
  if (-not $KelsonWin) { Open-Kelson "http://127.0.0.1:8080/" }  # the loading window turns into the terminal by itself
  Hide-KelsonConsole
  $L = $null; try { $L = New-Object Net.HttpListener; $L.Prefixes.Add("http://localhost:8091/"); $L.Start() } catch { $L = $null }
  $task = $null; $stopped = $false
  while (-not $P.HasExited) {
    if ($L) {
      if (-not $task) { $task = $L.GetContextAsync() }
      if ($task.Wait(1000)) { $c = $task.Result; $task = $null
        try { $c.Response.AddHeader("Access-Control-Allow-Origin", "http://127.0.0.1:8080")
          if ($c.Request.Url.AbsolutePath -eq "/stop" -and $c.Request.QueryString["t"] -eq $Tok) { $c.Response.StatusCode = 200; $c.Response.Close(); $stopped = $true; Stop-Process -Id $P.Id -Force; break }
          $c.Response.StatusCode = 403; $c.Response.Close() } catch { } }
    } else { Start-Sleep 1 }
  }
  if ($L) { try { $L.Stop() } catch { } }
  if ($stopped) { try { Remove-Item (Join-Path $Here "kit.json") -ErrorAction SilentlyContinue } catch { }; [Environment]::Exit(0) }
}
if ($P.HasExited) { Show-KelsonConsole; Write-Host "Gemma 4 stopped. The last lines of its log:" -ForegroundColor Red; Get-Content $Log -Tail 15 -ErrorAction SilentlyContinue }
