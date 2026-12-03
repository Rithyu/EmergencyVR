# Development Status

Last updated: 2026-12-03 (session 1, complete)

## Completed

- Repository structure (backend/, frontend/, assets/, benchmarks/, docs/, scripts/).
- `assets/building_graph.json`: single source of truth for the two-floor building
  nav graph (25 nodes, 25 edges, room rectangles for geometry), synced into the
  frontend via `scripts/sync-assets.mjs` and loaded identically by both
  backend (Python) and frontend (TS).
- Backend core simulation (`backend/app/core/`): `graph.py`, `fire.py`,
  `smoke.py`, `pathfinding.py` (A* baseline + hazard-aware route, documented
  cost model, node exclusion, no-safe-route handling), `npc.py`,
  `scenario.py` (6 scenarios), `adaptive_difficulty.py` (deterministic
  rule-based, not ML), `assessment.py` (5-category weighted scoring),
  `simulation.py` (fixed-timestep run + server-authoritative replay
  verification), `benchmark.py` (reproducible baseline-vs-hazard-aware suite).
- Backend persistence (`backend/app/database`, `app/models/models.py`):
  SQLAlchemy models for trainees, sessions, events, movement samples,
  assessments, difficulty history, benchmark results, preferences. SQLite.
- Backend API (`backend/app/api`, FastAPI): scenarios, trainees, sessions
  (create/events/movement/complete/assessment/replay), adaptive difficulty,
  preferences, benchmarks (run/latest/summary), health.
- Backend tests: **62/62 passing** (`backend/tests`, pytest).
- Frontend (Vite + React + TS + R3F + Zustand + Tailwind + Recharts):
  - Procedural 3D building geometry (`rendering/buildingGeometry.ts`) from
    the shared graph - walls with door gaps, floors, ceiling, a staircase
    with real horizontal run, instanced meshes for repeated elements.
  - Client-side TypeScript simulation port (`navigation/`, `simulation/`)
    mirroring the backend model for responsive 60fps gameplay - see
    `docs/ARCHITECTURE.md` "Why two implementations" for the documented
    trade-off and why the backend remains the sole scoring authority.
  - Desktop player controller (WASD/mouse/crouch/interact/pause/minimap) with
    wall-collision checks against real generated geometry.
  - WebXR integration (`@react-three/xr`, `useXRSupport.ts`) with genuine
    runtime capability detection and desktop fallback - no faked VR support.
  - All 7 pages: Dashboard, Scenario Selection, 3D Simulation, Performance
    Analysis, Replay & Heatmap, Research & Comparison, Settings.
  - HUD, minimap (with live hazard overlay and recommended route), pause menu.
- Frontend unit tests (Vitest): **12/12 passing**, covering the TS simulation
  port against the same documented behaviours as the backend pytest suite.
- E2E tests (Playwright, against the real dual-server app, no mocking):
  **2/2 passing** (full training flow across all 7 pages; scenario list
  completeness).
- Production build: `tsc --noEmit` clean; `npm run build` succeeds.
- Real benchmark run and recorded (`benchmarks/results.json`,
  `docs/EXPERIMENTAL_RESULTS.md`) - including finding and fixing a
  measurement inconsistency in the exposure calculation before reporting it
  (see `docs/EXPERIMENTAL_RESULTS.md` and git history for `benchmark.py`).
- Documentation set, all written against the real, current implementation:
  `ARCHITECTURE.md`, `METHODOLOGY.md`, `NOVELTY.md`, `CGVR_CONCEPTS.md`,
  `ALGORITHMS.md`, `EXPERIMENTAL_RESULTS.md`, `TEST_REPORT.md`,
  `USER_GUIDE.md`, `LIMITATIONS.md`, `DEMO_SCRIPT.md`, `VIVA_QUESTIONS.md`.
- `README.md`, `.env.example`, startup/setup/test scripts for
  Windows (`.ps1`) and macOS/Linux (`.sh`).

## Known architectural decision (documented, not a gap)

Gameplay (player movement, 60fps rendering, fire/smoke/NPC visuals) runs
client-side in TypeScript for responsiveness. Nothing that affects a
trainee's score is trusted from the client: the backend replays the scenario
deterministically from its seed plus the trainee's raw movement/interaction
log and recomputes hazard exposure itself (`simulation.verify_session`). See
`docs/ARCHITECTURE.md`.

## Explicitly unverified (see docs/LIMITATIONS.md)

No physical WebXR headset was available in this development environment.
Runtime VR-capability detection and desktop fallback were verified; actual
controller locomotion and stereo rendering on real hardware were not, and
this is stated rather than implied as working.
