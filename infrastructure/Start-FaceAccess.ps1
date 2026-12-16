[CmdletBinding()]
param([switch]$SyntheticResearch, [switch]$ConnectAndroid, [switch]$Stop)
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Use Windows PowerShell for Windows user-bound key protection.' }
function New-FaceAccessSecret {
    $bytes = New-Object byte[] 32
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    [Convert]::ToBase64String($bytes)
}
function Invoke-FaceAccessDocker {
    & docker @args
    if ($LASTEXITCODE -ne 0) { throw 'Docker failed. Check Docker Desktop, network access and free ports.' }
}
function Invoke-FaceAccessCompose {
    Invoke-FaceAccessDocker compose -f docker-compose.yml -f infrastructure/research.yml --profile research @args
}
Push-Location (Join-Path $PSScriptRoot '..')
$previous = @{}
foreach ($name in 'JWT_SECRET_BASE64','PHOTO_KEY_BASE64','AI_TOKEN','RESEARCH_ONLY','RESEARCH_VIEWER_THRESHOLD') {
    $previous[$name] = [Environment]::GetEnvironmentVariable($name)
}
try {
    $env:JWT_SECRET_BASE64 = New-FaceAccessSecret
    $env:PHOTO_KEY_BASE64 = New-FaceAccessSecret
    $env:AI_TOKEN = ''
    $env:RESEARCH_ONLY = 'no'
    $env:RESEARCH_VIEWER_THRESHOLD = '0'
    if ($Stop) {
        Invoke-FaceAccessCompose down
        return
    }
    $file = Join-Path $env:LOCALAPPDATA 'FaceAccess-photo-key.xml'
    if (!(Test-Path $file)) {
        ConvertTo-SecureString $env:PHOTO_KEY_BASE64 -AsPlainText -Force | Export-Clixml -Path $file -NoClobber
    }
    $protectedKey = Import-Clixml -Path $file
    $env:PHOTO_KEY_BASE64 = [Net.NetworkCredential]::new('', $protectedKey).Password
    if ([Convert]::FromBase64String($env:PHOTO_KEY_BASE64).Length -ne 32) { throw 'Invalid photo key.' }
    if ($SyntheticResearch) {
        $env:AI_TOKEN = New-FaceAccessSecret
        $env:RESEARCH_ONLY = 'yes'
        $env:RESEARCH_VIEWER_THRESHOLD = '0.5'
        $models = New-Item -ItemType Directory -Path ai-service/models -Force
        if (!(Test-Path ai-service/models/yunet.onnx) -or !(Test-Path ai-service/models/w600k_mbf.onnx)) {
            Invoke-FaceAccessDocker build -t faceaccess-model-fetch:local ./ai-service
            $fetch = (Resolve-Path ai-service/fetch_models.py).Path
            Invoke-FaceAccessDocker run --rm --user 0 --entrypoint python -e RESEARCH_ONLY=yes -v "${fetch}:/app/fetch_models.py:ro" -v "$($models.FullName):/app/models" faceaccess-model-fetch:local fetch_models.py
        }
        Invoke-FaceAccessCompose up -d --build ai
    } else {
        Invoke-FaceAccessCompose stop ai
        Invoke-FaceAccessCompose up -d --build api
    }
    $ready = $false
    for ($attempt=0; $attempt -lt 60; $attempt++) {
        try { Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8080/v1/auth/me -TimeoutSec 3 | Out-Null }
        catch {
            if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq 401) { $ready = $true; break }
        }
        Start-Sleep -Seconds 2
    }
    if (!$ready) { throw 'API did not start. Inspect the api container in Docker Desktop.' }
    if ($SyntheticResearch) {
        Invoke-FaceAccessCompose exec -T ai python -c 'import socket; socket.create_connection((socket.inet_ntoa(bytes([127,0,0,1])),8091),3).close()'
    }
    if ($ConnectAndroid) {
        & adb reverse tcp:8080 tcp:8080
        if ($LASTEXITCODE -ne 0) { throw 'Unlock one Android device and approve USB debugging.' }
    }
    Write-Host 'FaceAccess API ready on 127.0.0.1:8080. Use synthetic photos only.'
} finally {
    foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name]) }
    Pop-Location
}
