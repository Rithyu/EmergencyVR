# Novelty

Five required novelties, each genuinely implemented (not a disconnected demo)
and sharing one simulation state per `docs/ARCHITECTURE.md`.

## 1. Dynamic Hazard-Aware Evacuation

**Files:** `backend/app/core/pathfinding.py`,
`frontend/src/navigation/pathfinding.ts`

Cost model (identical on both sides, documented in `docs/ALGORITHMS.md`):

```
edge_cost = distance * W_distance
          + fire_risk(dest)  * W_fire        (hazard-aware only)
          + smoke_risk(dest) * W_smoke       (hazard-aware only)
          + congestion(dest) * W_congestion  (hazard-aware only)
```

Any node whose fire risk is at or above `UNSAFE_FIRE_RISK = 0.75`, or that is
explicitly blocked, is **excluded from the search graph entirely** - not
merely penalized - so the router can never return a route through an unsafe
node. If no exit remains reachable, `RouteResult.reachable = False` with an
explanation, rather than a best-effort unsafe path
(`backend/tests/test_pathfinding.py::test_no_safe_route_when_all_exits_blocked`).
Routes are recalculated every simulation tick as fire/smoke/congestion/blocked
edges change. The Research & Comparison page
(`frontend/src/pages/ResearchComparison.tsx`) shows the baseline-vs-proposed
comparison with real measured numbers (`docs/EXPERIMENTAL_RESULTS.md`).

## 2. Adaptive Emergency Scenario Engine

**Files:** `backend/app/core/adaptive_difficulty.py`,
`backend/app/api/routes_trainees.py` (`/trainees/{id}/adaptive/{scenario_id}`)

Deterministic, rule-based (explicitly **not** machine learning) difficulty
selection for the "Adaptive Emergency Challenge" scenario, based on the
trainee's last 3 sessions on that scenario:

- avg score &ge; 85 and all completed &rarr; **increased** (3 fires, 130%
  smoke rate, 5 occupants, 1 pre-blocked exit)
- avg score &lt; 50, or any incomplete &rarr; **reduced** (1 fire, 70% smoke
  rate, 1 occupant, no blocked exits)
- otherwise &rarr; **baseline** (2 fires, standard smoke, 3 occupants)

Every decision returns a plain-English `explanation` string naming the actual
scores considered (`AdaptiveDecision.explanation`), surfaced to the trainee -
see `backend/tests/test_adaptive_difficulty.py` for the exact thresholds
verified.

## 3. Explainable Behavioural Assessment

**Files:** `backend/app/core/assessment.py`,
`frontend/src/pages/PerformanceAnalysis.tsx`

Five weighted categories (20/25/25/10/20, documented in
`docs/ALGORITHMS.md`), each computed from a `SessionMetrics` object derived
purely from recorded `SessionEvent`/`MovementSample` rows replayed through the
backend's own deterministic simulation
(`simulation.verify_session` &rarr; `assessment.derive_metrics` &rarr;
`assessment.score_session`) - never from client-reported totals. Every
category carries a human-readable `detail` string citing the actual numbers
(e.g. "Alarm activated at 12.3s (expected within 25s)"), and
`recommendations` are generated per category falling below a 70-point
threshold.

## 4. Post-Evacuation Replay and Risk Heatmap

**Files:** `backend/app/services/session_service.py::get_replay`,
`frontend/src/pages/ReplayHeatmap.tsx`

`GET /sessions/{id}/replay` returns the recorded movement log, the recorded
event log, and a recomputed hazard timeline
(`simulation.run_timeline`) for the scenario. The frontend reconstructs: the
trainee's actual path, the backend's recommended path, a scrubbable
play/pause timeline, and a hazard-exposure heatmap built by weighting time
spent at each node by the fire+smoke risk recorded there at that time -
computed from the real recorded data, not synthesized.

## 5. Dynamic Multi-Hazard Simulation

**Files:** `backend/app/core/simulation.py` (`ScenarioRun`),
`backend/app/core/scenario.py` (`multi_fire` scenario)

Fire (multiple simultaneous sources, with organic spread to adjacent
flammable rooms), smoke (diffusion/dissipation field), NPC congestion, and
scheduled exit-blocking events all update inside one `ScenarioRun` object per
tick and feed the **same** pathfinding cost function - not independent visual
layers. `backend/tests/test_simulation.py` verifies that blocking an edge
mid-scenario changes the computed route; `test_benchmark.py` verifies the
benchmark suite observes that same effect (`test_benchmark_reflects_blocked_exit_after_schedule`).

## Novelty vs. "walking through a building with animated fire"

The differentiator is that every visual hazard (fire intensity, smoke
density, congestion) is also a **numeric field consumed by the pathfinder and
the scorer**, not a decorative particle effect. Removing the fire particles
would not remove the fire's effect on routing or scoring - they are driven by
the same `FireEngine.node_intensity` / `SmokeEngine.density` maps.
