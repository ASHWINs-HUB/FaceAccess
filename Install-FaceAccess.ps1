# Non-commercial synthetic research setup. Requires Windows, Android platform tools and Docker Desktop.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][switch]$SyntheticResearch)
$ErrorActionPreference = 'Stop'
if (-not $SyntheticResearch) { throw 'Review docs/recognition.md first. This app is only for synthetic research.' }
if ($env:OS -ne 'Windows_NT') { throw 'This installer requires Windows.' }
Get-Command docker,adb -ErrorAction Stop | Out-Null
& docker info --format '{{.ServerVersion}}'
if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop with Linux containers.' }
$device = & adb get-state
if ($LASTEXITCODE -ne 0 -or $device -ne 'device') { throw 'Connect one unlocked Android device and approve USB debugging.' }
$base = 'https://github.com/ASHWINs-HUB/FaceAccess/releases/download/albums-51387530666'
$file = Join-Path ([System.IO.Path]::GetTempPath()) ("FaceAccess-" + [guid]::NewGuid().ToString() + ".apk")
try {
    Invoke-WebRequest -UseBasicParsing -Uri "$base/FaceAccess-research.apk" -OutFile $file
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash
    if ($hash -ne '8e0ab0c7223210f2841581ebe4b9c2bbc329ac5ac9b73ce96489728d000fd992') { throw 'APK integrity check failed. Installation stopped.' }
    & adb install -r $file
    if ($LASTEXITCODE -ne 0) { throw 'Installation failed. Check available space and any existing app signature conflict.' }
} finally {
    if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
}
& "$PSScriptRoot\infrastructure\Start-FaceAccess.ps1" -SyntheticResearch -ConnectAndroid
& adb shell monkey -p app.faceaccess.mobile -c android.intent.category.LAUNCHER 1
if ($LASTEXITCODE -ne 0) { Write-Warning 'Open FaceAccess from your phone.' }
