# Test Report

All results below are from actually running the test suites against this
repository, not asserted from memory. Re-run with `scripts/test.ps1` /
`scripts/test.sh`.

## Backend (pytest)

```
$ .venv/Scripts/python.exe -m pytest tests/ -v
...
62 passed, 1 warning in 16.60s
```

Coverage by file:

| File | What it verifies |
|---|---|
| `test_graph.py` | Nav graph loads all 25 nodes/25 edges, is fully connected, staircase spans floors |
| `test_fire.py` | Growth while fueled, burnout when fuel exhausted, distance-based risk decay, organic spread to adjacent flammable rooms, intensity never exceeds 1.0 |
| `test_smoke.py` | Accumulation near fire, visibility reduction, dissipation after extinguishing, outdoor nodes never hold smoke |
| `test_pathfinding.py` | Baseline reaches goal, hazard-aware avoids unsafe nodes, blocked-edge reroute, no-safe-route reporting, prefers safer-but-possibly-longer route, unreachable start handling |
| `test_npc.py` | Spawn/pathing, eventual evacuation, congestion contribution, reroute when blocked |
| `test_scenario.py` | All 6 scenarios registered, fire/NPC/edge references valid, unknown scenario raises, unique seeds |
| `test_adaptive_difficulty.py` | No-history baseline, high/low score branches, incomplete-session override, mid-score baseline, determinism, 3-session window |
| `test_assessment.py` | Metric derivation from raw events, unsafe-exposure counting, high-score and zero-score paths, dangerous-extinguisher penalty |
| `test_simulation.py` | Fixed-step stepping, scheduled edge blocking, route recalculation after block, timeline snapshot generation, server-side replay/exposure derivation |
| `test_benchmark.py` | Row generation, blocked-exit effect on baseline distance, reproducibility for identical seed, summary/serialization |
| `test_api_scenarios.py` | Scenario list/detail/full endpoints, 404 on unknown scenario, health check |
| `test_api_sessions.py` | Full session lifecycle (create → events → movement → complete → assessment), duplicate-event rejection, replay endpoint, adaptive endpoint default, preferences round-trip |
| `test_api_benchmarks.py` | 404 before any run, run-and-store, latest/summary retrieval |

## Frontend type checking and build

```
$ npx tsc --noEmit        -> exit 0, no errors
$ npm run build           -> succeeds (chunk-size warning only, see note below)
```

Note: the production bundle exceeds Vite's 500KB chunk-size advisory
threshold (~1.6MB raw / ~470KB gzipped), driven by Three.js/React Three
Fiber. This is a warning, not an error, and is typical for WebGL
applications; code-splitting was not pursued given project scope.

## Frontend unit tests (Vitest)

```
$ npx vitest run
 ✓ tests/unit/graph.test.ts (2 tests)
 ✓ tests/unit/pathfinding.test.ts (5 tests)
 ✓ tests/unit/fire-smoke.test.ts (5 tests)
 Test Files  3 passed (3)
      Tests  12 passed (12)
```

These assert the TypeScript simulation port (`src/navigation`,
`src/simulation`) exhibits the same documented behaviours as the backend's
pytest suite: graph connectivity, hazard-node exclusion, blocked-exit
reroute, no-safe-route reporting, fire growth/spread, smoke
accumulation/outdoor-exclusion.

## End-to-end tests (Playwright, against the real running app)

```
$ npx playwright test
 ✓ full training flow (18.4s)
 ✓ scenario list shows all six scenarios with objectives (2.1s)
 2 passed (42.8s)
```

`playwright.config.ts` starts both the real backend (port 8010, isolated
SQLite file) and the real frontend dev server (port 5190) and drives them
with a headless Chromium browser - no API mocking.

**"full training flow"** exercises: trainee profile creation → dashboard →
scenario selection (asserts all 6 "Start Scenario" links present) → start
Basic Evacuation → assert the WebGL `<canvas>` renders and the HUD/objectives
panel appear → session completion → assert the returned assessment has a
`route_selection` category and a non-negative score → navigate to the
Performance Analysis page and assert it renders the score → navigate to
Replay & Heatmap and assert its canvas renders → navigate to Research &
Comparison, run the real benchmark suite via the UI, and assert summary
stats appear → navigate to Settings, change graphics quality, save, and
assert the confirmation appears.

**Methodological note on session completion in this test:** rather than
scripting pixel-perfect WASD movement through doorways in a headless browser
(not a meaningful correctness signal, and fragile), the test calls the same
`completeSession()` store method that the real "dwell at the assembly point"
trigger calls (`SimulationTicker` in `pages/Simulation.tsx`). This still
exercises the entire real pipeline - event/movement flushing, the backend's
`verify_session` replay, `derive_metrics`, `score_session`, persistence, and
every downstream page - everything except the literal keyboard-driven
pathing through the 3D scene, which is verified instead by: (a) the
collision/controls code being exercised and screenshotted manually during
development (see below), and (b) the pathfinding/collision unit tests.

## Manual verification performed

- Captured and visually inspected a screenshot of the running Simulation
  page (desktop mode): confirmed the building geometry (walls with door
  gaps, floor, ceiling, staircase), HUD (timer, objectives, fire alert,
  WebXR-unavailable notice), minimap (room outlines, fire/smoke overlay,
  recommended route, player marker) and an interactable prop (fire alarm) all
  render correctly with no blank/broken geometry.
- Confirmed desktop WASD + mouse-look + collision + crouch + interact + pause
  + minimap-toggle key bindings are wired (`PlayerController.tsx`) and that
  the player cannot walk through a wall without a door gap (collision AABB
  check against every generated wall segment).

## Not verified (explicitly)

- **Physical VR headset testing.** No WebXR-capable headset was available in
  this development environment. `useXRSupport()`'s runtime capability
  detection (`navigator.xr.isSessionSupported`) was exercised automatically
  (it correctly reports "unsupported" in the Playwright/Chromium environment
  used here, and the UI correctly falls back to desktop mode and states this
  on screen - see the E2E screenshot and `docs/LIMITATIONS.md`), but
  controller-driven VR locomotion and stereoscopic rendering on real hardware
  were not. This is stated here rather than implied by omission.
- Automated accessibility audits, cross-browser testing (only Chromium was
  used), and load/stress testing of the backend under concurrent sessions
  were not performed.
- Rendering frame-rate was not captured as a formal automated benchmark (see
  `docs/EXPERIMENTAL_RESULTS.md`).
