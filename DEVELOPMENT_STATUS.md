# Development Status

Last updated: 2026-12-03 (session 1, in progress)

## Completed

- Repository structure (backend/, frontend/, assets/, benchmarks/, docs/, scripts/).
- `assets/building_graph.json`: single source of truth for the two-floor building
  nav graph (25 nodes, 25 edges, room rectangles for geometry) - will be loaded
  identically by backend (Python) and frontend (TS).
- Backend core simulation (`backend/app/core/`):
  - `graph.py` - graph loader.
  - `fire.py` - fire propagation model (growth, fuel, distance-decay, spread to
    adjacent flammable rooms).
  - `smoke.py` - smoke density diffusion/dissipation field.
  - `pathfinding.py` - A* baseline + hazard-aware route, documented cost model,
    no-safe-route handling.
  - `npc.py` - simplified occupant/congestion agents.
  - `scenario.py` - 6 scenario configs with scheduled hazard events.
  - `adaptive_difficulty.py` - deterministic rule-based adaptive difficulty.
  - `assessment.py` - 5-category weighted scoring from real events.
  - `simulation.py` - fixed-timestep ScenarioRun + server-authoritative replay
    verification (`verify_session`) that recomputes hazard exposure itself
    instead of trusting client-submitted numbers.
  - `benchmark.py` - reproducible baseline-vs-hazard-aware benchmark suite.
- Backend persistence (`backend/app/database`, `app/models/models.py`):
  SQLAlchemy models for trainees, sessions, events, movement samples,
  assessments, difficulty history, benchmark results, preferences. SQLite.
- Backend API (`backend/app/api`, FastAPI): scenarios, trainees, sessions
  (create/events/movement/complete/assessment/replay), adaptive difficulty,
  preferences, benchmarks (run/latest/summary), health.
- Backend tests: **61/61 passing** (`backend/tests`, pytest) covering every
  core module above plus full API/DB integration (session lifecycle, duplicate
  event rejection, replay, adaptive endpoint, preferences, benchmarks).

## In progress / next

- Frontend scaffold (Vite + React + TS + R3F + Zustand + Tailwind + Recharts).
- 3D building environment (procedural geometry from building_graph.json).
- Client-side real-time simulation port (fire/smoke/npc/player controller) -
  see ARCHITECTURE.md (to be written) for why this is a second implementation
  of the same model, and why the server recomputation above is the score of
  record rather than trusting the client.
- Pages: Dashboard, Scenario Selection, 3D Simulation, Performance Analysis,
  Replay & Heatmap, Research & Comparison, Settings.
- WebXR integration with graceful desktop fallback.
- Frontend tests (Vitest) and Playwright E2E.
- Documentation set (ARCHITECTURE.md, METHODOLOGY.md, NOVELTY.md,
  CGVR_CONCEPTS.md, ALGORITHMS.md, EXPERIMENTAL_RESULTS.md, TEST_REPORT.md,
  USER_GUIDE.md, LIMITATIONS.md, DEMO_SCRIPT.md, VIVA_QUESTIONS.md).
- Startup scripts for Windows/macOS/Linux.
- Running the real benchmark suite and recording actual results.

## Known architectural decision (documented, not a gap)

Gameplay (player movement, 60fps rendering, fire/smoke/NPC visuals) runs
client-side in TypeScript for responsiveness. Nothing that affects a
trainee's score is trusted from the client: the backend replays the scenario
deterministically from its seed plus the trainee's raw movement/interaction
log and recomputes hazard exposure itself (`simulation.verify_session`).
