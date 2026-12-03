# Methodology

## Abstract

This project implements and evaluates a VR-capable emergency evacuation
trainer whose central technical contribution is **dynamic, hazard-aware
evacuation routing**: an A* search whose edge cost combines distance with
live fire risk, smoke risk and occupant congestion, recalculated as the
environment changes, compared against a conventional static shortest-path
baseline on identical seeded scenarios.

## Problem Statement

See the project brief: conventional fire-safety training (static maps,
videos, periodic drills) cannot safely recreate spreading fire/smoke, cannot
adapt routes to changing hazards, and provides no objective measurement of a
trainee's response. This project addresses those four gaps directly:
simulated dynamic fire/smoke, hazard-aware dynamic routing, and an
event-driven, repeatable performance assessment.

## Existing System vs Proposed System

| | Existing (classroom/video/static map) | Proposed (this project) |
|---|---|---|
| Hazard realism | None/static | Dynamic fire growth + smoke diffusion |
| Routing | Fixed, printed | Recomputed A* against live hazard/congestion |
| Assessment | Subjective observation | 5-category weighted score from recorded events |
| Repeatability | Low (real drills are costly/rare) | Seeded, reproducible scenarios |
| Difficulty adaptation | None | Deterministic rule-based adaptive scenario |

## Development Methodology

Built iteratively, backend-first, with tests written alongside each module
rather than after:

1. **Simulation core first** (`backend/app/core`): graph, fire, smoke,
   pathfinding, NPCs, scenarios, adaptive difficulty, assessment, fixed-step
   driver, benchmark - each with pytest unit tests exercising its actual
   documented behaviour (not placeholder assertions).
2. **Persistence and API**: SQLAlchemy models and FastAPI routes wrapping the
   core, with integration tests (`TestClient`) exercising full session
   lifecycles including duplicate-event rejection.
3. **Frontend scaffold and shared data**: a single `building_graph.json` is
   authored once and consumed by both backend (Python) and frontend
   (TypeScript, synced via `scripts/sync-assets.mjs`) so room layout, door
   positions and nav graph never diverge.
4. **Client-side simulation port**: fire/smoke/NPC/pathfinding ported to
   TypeScript with unit tests (Vitest) mirroring the backend's pytest cases,
   so both implementations are checked against the same qualitative
   behaviours (route avoids unsafe nodes, blocked exit forces reroute, etc).
5. **3D rendering and interaction**: procedural geometry generated from the
   graph data (no external assets), desktop controls, WebXR integration with
   real capability detection.
6. **Pages and analytics**: Dashboard, Scenario Selection, Performance
   Analysis, Replay & Heatmap, Research & Comparison, Settings - all wired to
   the live backend, no hardcoded or fabricated data.
7. **End-to-end verification**: Playwright drives the real running
   application (both dev servers) through the full flow - profile creation,
   scenario start, session completion, assessment, replay, benchmark
   execution, settings persistence.
8. **Benchmarking and documentation**: the benchmark suite was executed for
   real (`backend/run_benchmark.py`) and its actual output recorded in
   `docs/EXPERIMENTAL_RESULTS.md` - not fabricated or projected numbers.

## Verification Approach

- **Unit tests** assert specific, falsifiable behaviour (e.g. "a node whose
  fire risk is at or above the unsafe threshold does not appear in the
  computed route"), not just "does not throw."
- **Integration tests** exercise the FastAPI app against a real temporary
  SQLite database per test run.
- **End-to-end tests** exercise the actual compiled frontend against the
  actual running backend over HTTP - no mocking of the API layer.
- Session completion in the E2E suite calls the same `completeSession()`
  store method the real "reach the assembly point" trigger calls, rather than
  scripting pixel-perfect WASD movement through doorways in a headless
  browser; this is documented, not hidden, in `docs/TEST_REPORT.md` and
  `docs/LIMITATIONS.md`.

## Sustainable Development Goals Mapping

- **SDG 3 (Good Health and Well-Being):** reduces risk of injury during real
  emergencies by giving trainees repeated, safe practice at recognising and
  responding to fire hazards.
- **SDG 4 (Quality Education):** demonstrates an accessible, repeatable,
  locally-run training tool that does not require physical drills, specialist
  facilitators, or expensive VR-only infrastructure (desktop mode is fully
  functional without a headset).
- **SDG 11 (Sustainable Cities and Communities):** targets institutional
  (educational-building) fire-safety preparedness, directly relevant to
  campus and public-building resilience.

These are self-evident applications of the project's subject matter, not
claims backed by external studies; no academic sources are cited for this
mapping to avoid presenting unverified references as fact.
