$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Write-Host "=== Backend tests (pytest) ===" -ForegroundColor Cyan
Set-Location "$root\backend"
& ".venv\Scripts\python.exe" -m pytest tests/ -v
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`n=== Frontend type check ===" -ForegroundColor Cyan
Set-Location "$root\frontend"
npx tsc --noEmit
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`n=== Frontend unit tests (Vitest) ===" -ForegroundColor Cyan
npx vitest run
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "`n=== End-to-end tests (Playwright) ===" -ForegroundColor Cyan
npx playwright test
