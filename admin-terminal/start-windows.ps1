# KELSON Super Admin terminal with Gemma 4 on this computer (Windows 10/11).
# First run downloads, once: llama.cpp (MIT, release b12826) and the strongest Gemma 4 (Apache-2.0) this computer's memory
# can run: 26B-A4B (14.6 GB, 24 GB+ memory), E4B (4.6 GB, 10 GB+) or E2B (2.8 GB). $env:KELSON_MODEL = 26b|e4b|e2b chooses it.
# Each file is checked with SHA-256 at a pinned revision. Then it starts Gemma 4 on this computer only (127.0.0.1:8080) and opens the terminal in your browser.
# Nothing you ask Gemma 4 leaves this computer. Close this window to stop it.
$ErrorActionPreference = "Stop"; $ProgressPreference = "SilentlyContinue"
$Tag = "b12826"
$MemGB = [int]((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)
$Pick = if ($env:KELSON_MODEL) { $env:KELSON_MODEL } elseif ($MemGB -ge 24) { "26b" } elseif ($MemGB -ge 10) { "e4b" } else { "e2b" }
switch ($Pick) {
  "26b" { $Repo = "gemma-4-26B-A4B-it-GGUF"; $Rev = "1ca99aae748b4b01f609fa51eb23682ee5f00b85"; $Model = "gemma-4-26B-A4B-it-Q4_0.gguf"
          $ModelSha = "d208665ab1cd3a69f7a9a4bc59430e8448c8093d9b06334f566ac59d6d504a03"; $ModelSize = 14618145824; $MName = "Gemma 4 26B-A4B (14.6 GB)" }
  "e4b" { $Repo = "gemma-4-E4B-it-GGUF"; $Rev = "8903cb408c7df39cde2ed15fac397e6d7be92951"; $Model = "gemma-4-E4B-it-Q4_0.gguf"
          $ModelSha = "a555b900214b477d8880e7832e0b8925e139b0159640036b09fe472b6f2097f2"; $ModelSize = 4590807392; $MName = "Gemma 4 E4B (4.6 GB)" }
  default { $Repo = "gemma-4-E2B-it-GGUF"; $Rev = "2a8538c2e2d4687953a86c422c7c623cfd022880"; $Model = "gemma-4-E2B-it-Q4_0.gguf"
          $ModelSha = "8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52"; $ModelSize = 2841481184; $MName = "Gemma 4 E2B (2.8 GB)" }
}
Write-Host "This computer has about $MemGB GB of memory: using $MName."
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Dir = Join-Path $env:LOCALAPPDATA "KELSON\terminal"
New-Item -ItemType Directory -Force -Path $Dir | Out-Null
$Suf = if ($env:PROCESSOR_ARCHITECTURE -eq "ARM64") { "bin-win-cpu-arm64.zip" } else { "bin-win-cpu-x64.zip" }
function Sha($p) { (Get-FileHash -Algorithm SHA256 -Path $p).Hash.ToLower() }

# 1) llama.cpp, checked against the SHA-256 that GitHub publishes for the release file
$LL = Join-Path $Dir "llama-$Tag"
if (-not (Test-Path (Join-Path $LL ".ok"))) {
  Write-Host "Downloading llama.cpp $Tag..."
  $rel = Invoke-RestMethod -Uri "https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/$Tag" -Headers @{ "User-Agent" = "kelson-terminal" }
  $a = $rel.assets | Where-Object { $_.name -like "*$Suf" } | Select-Object -First 1
  if (-not $a -or -not ($a.digest -match '^sha256:([0-9a-f]{64})$')) { throw "Couldn't find the llama.cpp file and its checksum for this computer." }
  $want = $Matches[1]; $zip = Join-Path $Dir "llama.zip"
  curl.exe -fL --retry 3 -o $zip $a.browser_download_url; if ($LASTEXITCODE) { throw "Download failed." }
  if ((Sha $zip) -ne $want) { Remove-Item $zip; throw "llama.cpp file check failed. Please try again." }
  if (Test-Path $LL) { Remove-Item -Recurse -Force $LL }
  Expand-Archive -Path $zip -DestinationPath $LL; Remove-Item $zip; New-Item -ItemType File -Path (Join-Path $LL ".ok") | Out-Null
}
$Server = Get-ChildItem -Path $LL -Recurse -Filter "llama-server.exe" | Select-Object -First 1
if (-not $Server) { throw "llama-server.exe not found in the download." }

# 2) Gemma 4, checked against KELSON's pinned SHA-256 and size
$M = Join-Path $Dir $Model
if (-not (Test-Path $M)) {
  Write-Host "Downloading $MName, once; it can resume if the connection drops..."
  curl.exe -fL --retry 5 -C - -o "$M.part" "https://huggingface.co/ggml-org/$Repo/resolve/$Rev/$Model"; if ($LASTEXITCODE) { throw "Download stopped. Run again to resume." }
  if ((Get-Item "$M.part").Length -ne $ModelSize -or (Sha "$M.part") -ne $ModelSha) { Remove-Item "$M.part"; throw "Gemma 4 file check failed. Please run again." }
  Move-Item "$M.part" $M
}

# 3) start Gemma 4 on this computer only, serving the terminal page from this folder
Write-Host "Gemma 4 is starting. The terminal opens at http://127.0.0.1:8080/  (close this window to stop it)"
Start-Job -ScriptBlock { Start-Sleep 6; Start-Process "http://127.0.0.1:8080/" } | Out-Null
& $Server.FullName -m $M --host 127.0.0.1 --port 8080 --path $Here -c 8192 --jinja
