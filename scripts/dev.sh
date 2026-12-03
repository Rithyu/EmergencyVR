#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

port_in_use() {
  (command -v lsof >/dev/null && lsof -i ":$1" -sTCP:LISTEN >/dev/null 2>&1) \
    || (command -v nc >/dev/null && nc -z localhost "$1" 2>/dev/null)
}

if port_in_use 8010; then
  echo "Port 8010 is already in use. Stop whatever is using it, or edit this script / frontend/src/services/api.ts to use a different backend port." >&2
  exit 1
fi
if port_in_use 5190; then
  echo "Port 5190 is already in use. Stop whatever is using it, or edit this script / frontend/vite.config.ts to use a different frontend port." >&2
  exit 1
fi

echo "Starting backend on http://localhost:8010 ..."
(cd "$ROOT/backend" && .venv/bin/python -m uvicorn app.main:app --port 8010) &
BACKEND_PID=$!
trap 'kill $BACKEND_PID 2>/dev/null || true' EXIT

echo "Starting frontend on http://localhost:5190 ..."
cd "$ROOT/frontend"
npm run dev
