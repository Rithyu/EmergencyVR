$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Write-Host "Setting up backend..."
Set-Location "$root\backend"
if (-not (Test-Path ".venv")) { python -m venv .venv }
& ".venv\Scripts\python.exe" -m pip install --upgrade pip --quiet
& ".venv\Scripts\python.exe" -m pip install -r requirements.txt --quiet

Write-Host "Setting up frontend..."
Set-Location "$root\frontend"
npm install

Write-Host "`nSetup complete. Run scripts\dev.ps1 to start the app."
