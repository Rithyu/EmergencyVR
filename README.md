# VR-Based Emergency Evacuation and Fire Response Training

A desktop/WebXR training simulator for fire emergency evacuation, built for the
Computer Graphics and Virtual Reality (CGVR) course, RV College of Engineering.

Trainees navigate a procedurally generated two-floor building during a
simulated fire, respond to alarms and hazards, and receive an objective,
event-driven performance assessment. Routing uses a hazard-aware A* algorithm
that recalculates as fire, smoke, congestion and blocked exits change.

**This is an educational simulation.** It is not a certified fire-engineering
tool and its results do not establish real-world evacuation effectiveness -
see [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## Documentation

| Document | Contents |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System architecture, data flow, client/server split rationale |
| [docs/METHODOLOGY.md](docs/METHODOLOGY.md) | Development methodology and phases |
| [docs/NOVELTY.md](docs/NOVELTY.md) | The five required novelties and where each is implemented |
| [docs/CGVR_CONCEPTS.md](docs/CGVR_CONCEPTS.md) | Every required CG/VR concept mapped to file/function |
| [docs/ALGORITHMS.md](docs/ALGORITHMS.md) | Hazard-aware A*, fire/smoke model, adaptive difficulty, scoring formulas |
| [docs/EXPERIMENTAL_RESULTS.md](docs/EXPERIMENTAL_RESULTS.md) | Real, reproducible baseline-vs-proposed benchmark results |
| [docs/TEST_REPORT.md](docs/TEST_REPORT.md) | Actual test results (backend/frontend/E2E/build) |
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | How to use the application |
| [docs/LIMITATIONS.md](docs/LIMITATIONS.md) | Honest limitations and unverified items |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) | 5-minute jury demonstration sequence |
| [docs/VIVA_QUESTIONS.md](docs/VIVA_QUESTIONS.md) | Anticipated viva questions and answers |

## Project Structure

```
EmergencyVR/
  assets/building_graph.json   # single source of truth: nav graph + room geometry
  backend/                     # FastAPI + SQLAlchemy/SQLite
    app/core/                  # fire, smoke, pathfinding, scenarios, adaptive
                                # difficulty, assessment, simulation, benchmark
    app/api, app/services, app/models, app/schemas, app/database
    tests/                     # pytest (62 tests)
    run_benchmark.py           # standalone benchmark CLI
  frontend/                    # React + TypeScript + Vite + React Three Fiber
    src/navigation, src/simulation   # TS port of the backend core (gameplay)
    src/components/scene       # Building, fire/smoke, NPCs, player, VR
    src/components/hud, src/pages, src/stores, src/services
    tests/unit (Vitest), tests/e2e (Playwright)
  benchmarks/results.json      # last benchmark run's raw output
  docs/                        # see table above
  scripts/                     # setup/dev/test/benchmark scripts
```

## Technology Stack

- **Frontend:** React, TypeScript, Vite, Three.js, React Three Fiber, drei,
  @react-three/xr (WebXR), Zustand, Tailwind CSS, Recharts.
- **Backend:** Python, FastAPI, Pydantic, SQLAlchemy, SQLite.
- **Testing:** Pytest, Vitest, Playwright.

No paid APIs, no required cloud infrastructure, no external asset downloads.
Everything runs locally.

## Installation

Requires Node.js 18+ and Python 3.11+.

```bash
# Backend
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\pip install -r requirements.txt
# macOS/Linux:
.venv/bin/pip install -r requirements.txt

# Frontend
cd ../frontend
npm install
```

Or use the setup scripts: `scripts/setup.ps1` (Windows) / `scripts/setup.sh`
(macOS/Linux).

## Running

```bash
# One command, starts both servers:
# Windows:
scripts\dev.ps1
# macOS/Linux:
scripts/dev.sh
```

This starts the backend on **http://localhost:8010** and the frontend on
**http://localhost:5190**. Open the frontend URL in a browser.

If you prefer to run them manually in two terminals:

```bash
# Terminal 1 - backend
cd backend
.venv/Scripts/python.exe -m uvicorn app.main:app --port 8010   # Windows
.venv/bin/python -m uvicorn app.main:app --port 8010           # macOS/Linux

# Terminal 2 - frontend
cd frontend
npm run dev
```

The dev scripts check whether ports 8010/5190 are already in use and fail
with a clear message rather than silently colliding with another process.

## Production Build

```bash
cd frontend
npm run build      # outputs frontend/dist
npm run preview    # serve the production build locally
```

## Tests

```bash
scripts\test.ps1   # Windows - runs backend pytest + frontend vitest + Playwright
scripts/test.sh    # macOS/Linux
```

Or individually:

```bash
cd backend && .venv/Scripts/python.exe -m pytest tests/ -v
cd frontend && npm test            # Vitest unit tests
cd frontend && npx playwright test # Playwright E2E (starts both servers itself)
```

See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for actual results.

## Benchmarks

```bash
cd backend && .venv/Scripts/python.exe run_benchmark.py
```

Writes `benchmarks/results.json`. See
[docs/EXPERIMENTAL_RESULTS.md](docs/EXPERIMENTAL_RESULTS.md) for the
interpreted results.

## Desktop Controls

| Key | Action |
|---|---|
| W / A / S / D | Move |
| Mouse | Look around (click canvas to lock pointer) |
| E | Interact with highlighted object |
| C | Crouch (reduced smoke exposure) |
| M | Toggle minimap |
| Esc | Pause menu |

## VR

The app detects WebXR support at runtime (`navigator.xr.isSessionSupported`)
and shows a real "Enter VR" button only when a compatible headset/browser is
available; otherwise desktop mode is used and that is stated on screen - no
simulated VR support is ever claimed. See
[docs/LIMITATIONS.md](docs/LIMITATIONS.md) for what has and has not been
verified on physical headset hardware.
