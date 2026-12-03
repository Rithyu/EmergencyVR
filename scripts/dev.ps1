$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

function Test-PortFree($port) {
    $inUse = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    return -not $inUse
}

if (-not (Test-PortFree 8010)) {
    Write-Error "Port 8010 is already in use. Stop whatever is using it, or edit scripts\dev.ps1 / frontend\src\services\api.ts to use a different backend port."
    exit 1
}
if (-not (Test-PortFree 5190)) {
    Write-Error "Port 5190 is already in use. Stop whatever is using it, or edit scripts\dev.ps1 / frontend\vite.config.ts to use a different frontend port."
    exit 1
}

Write-Host "Starting backend on http://localhost:8010 ..."
$backend = Start-Process -FilePath "$root\backend\.venv\Scripts\python.exe" `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--port", "8010" `
    -WorkingDirectory "$root\backend" -PassThru -NoNewWindow

Write-Host "Starting frontend on http://localhost:5190 ..."
Set-Location "$root\frontend"
try {
    npm run dev
} finally {
    if ($backend -and -not $backend.HasExited) {
        Stop-Process -Id $backend.Id -Force
    }
}
