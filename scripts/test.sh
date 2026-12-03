#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "=== Backend tests (pytest) ==="
cd "$ROOT/backend"
.venv/bin/python -m pytest tests/ -v

echo
echo "=== Frontend type check ==="
cd "$ROOT/frontend"
npx tsc --noEmit

echo
echo "=== Frontend unit tests (Vitest) ==="
npx vitest run

echo
echo "=== End-to-end tests (Playwright) ==="
npx playwright test
