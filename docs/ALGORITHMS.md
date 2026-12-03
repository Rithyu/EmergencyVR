# Algorithms

All formulas below are implemented identically in
`backend/app/core/*` (Python, authoritative) and `frontend/src/simulation`,
`frontend/src/navigation/pathfinding.ts` (TypeScript, live gameplay) unless
noted as server-only.

## 1. Hazard-Aware A* Pathfinding

Reference: A* is the classical best-first search algorithm of Hart, Nilsson
and Raphael, "A Formal Basis for the Heuristic Determination of Minimum Cost
Paths," IEEE Transactions on Systems Science and Cybernetics, 1968 - the only
external citation in this project, included because it is foundational,
unambiguous, and easily verified. No other academic sources are cited
anywhere in this project; see `docs/METHODOLOGY.md`.

### Cost function

For an edge arriving at node `n`:

```
edge_cost(n) = base_distance(n) * W_distance
             + fire_risk(n)     * W_fire         [hazard-aware only]
             + smoke_risk(n)    * W_smoke        [hazard-aware only]
             + congestion(n)    * W_congestion   [hazard-aware only]
```

Default weights (`HazardWeights` / `DEFAULT_WEIGHTS`):
`W_distance = 1.0, W_fire = 40.0, W_smoke = 25.0, W_congestion = 10.0`. These
are configurable per call, not hardcoded into the search itself.

### Node exclusion (not just penalty)

A node is **excluded from the graph entirely** for a given search if, in
hazard-aware mode, `fire_risk(node) >= UNSAFE_FIRE_RISK (0.75)`, or if the
node is explicitly in the blocked set. This guarantees the algorithm can never
return a path through a node the model considers unsafe, regardless of
weighting - distinguishing it from a purely cost-penalized search that could
still select a dangerous node if every alternative were sufficiently longer.

### Heuristic and admissibility

`h(node) = euclidean_distance(node, goal) * W_distance`. Since every
additional cost term (fire/smoke/congestion) is non-negative, and the
distance term is never underestimated by straight-line distance, `h` never
overestimates true cost - so the heuristic is admissible and the search is
optimal with respect to the modeled cost function (standard A* guarantee).

### Multi-goal handling

There is more than one viable exit/assembly point. The implementation runs
one A* search per candidate goal from the configured goal list and keeps the
lowest-cost result (`find_route` / `findRoute`), rather than a single-source
multi-sink reformulation - a pragmatic choice justified by the small number
of goals (2 exits, 1 assembly point) and small graph size (25 nodes); see
`docs/EXPERIMENTAL_RESULTS.md` for measured execution time.

### No-safe-route handling

If every goal is unreachable under the exclusion rule above,
`RouteResult.reachable = False` with a `reason` string - the caller never
receives a path through an excluded node (`backend/tests/test_pathfinding.py::test_no_safe_route_when_all_exits_blocked`).

## 2. Fire Propagation Model

Educational graph-diffusion model - explicitly not a CFD simulation
(`backend/app/core/fire.py`). Each `FireSource` has `intensity ∈ [0,1]`,
`growth_rate`, `fuel`, `consumption_rate`, `influence_radius`.

Per fixed timestep `dt`:

```
if fuel <= 0:
    intensity -= 0.25 * dt          # burning out
else:
    intensity += growth_rate * ventilation * dt   (clamped to 1.0)
    fuel      -= consumption_rate * intensity * dt
```

Node-level risk field: for each active source, run a distance-limited
Dijkstra from the source's node up to `influence_radius` (graph distance, not
straight-line), then

```
contribution(n) = intensity * max(0, 1 - graph_distance(source, n) / influence_radius)
node_intensity(n) = max over all sources of contribution(n)
```

**Organic spread:** a room with `fuel > 0` that is not already burning
ignites a new `FireSource` (`intensity = 0.2`) once its `node_intensity`
reaches `IGNITION_THRESHOLD = 0.55`, capped at `MAX_AUTO_SOURCES = 6` active
sources.

## 3. Smoke Diffusion Model

`backend/app/core/smoke.py`. Per node, per timestep:

```
generation(n) = generation_rate * max(intensity of any fire source at n)
density(n) += generation(n) * dt
density(n) -= dissipation_rate * density(n) * dt     # exponential decay
```

Then, for every indoor-indoor edge, a simple diffusion exchange:

```
flow = diffusion_rate * (density(a) - density(b)) * dt
density(a) -= flow ; density(b) += flow
```

Outdoor node types (`exit`, `assembly`) are pinned to `density = 0`.
`visibility(n) = 1 - density(n)`, used for the HUD visibility overlay and
(conceptually) the crouch mechanic.

## 4. NPC / Congestion Model

`backend/app/core/npc.py`. Each NPC walks the **baseline** (non-hazard-aware)
shortest path to the nearest exit, re-planning whenever its next edge becomes
blocked. Congestion at a node is `min(1, occupant_count / NODE_CAPACITY)`
with `NODE_CAPACITY = 3.0`, fed into the hazard-aware cost function's
`W_congestion` term. This is a deliberately simplified, non-negotiating crowd
model - see `docs/LIMITATIONS.md`.

## 5. Adaptive Difficulty (Deterministic Rules)

`backend/app/core/adaptive_difficulty.py`. Over the trainee's last 3 sessions
on the target scenario:

```
avg_score = mean(overall_score over last <=3 sessions)
if no history:                              -> "intermediate" baseline
elif any session incomplete OR avg < 50:    -> "reduced"   (1 fire, 70% smoke, 1 NPC, 0 blocked exits)
elif avg >= 85:                             -> "increased" (3 fires, 130% smoke, 5 NPCs, 1 blocked exit)
else:                                        -> "baseline"  (2 fires, 100% smoke, 3 NPCs, 0 blocked exits)
```

Every branch returns a plain-English `explanation` citing the actual scores
considered. This is a fixed decision table, not a trained model, and is
never described as machine learning anywhere in the UI or docs.

## 6. Performance Assessment Scoring

`backend/app/core/assessment.py`. Weights sum to 100:
`reaction_alarm=20, route_selection=25, hazard_avoidance=25,
equipment_interaction=10, evacuation_efficiency=20`.

- **Reaction & Alarm** (not applicable &rarr; 100 if scenario doesn't require
  it): `score = clamp(100 - max(0, reaction_time - 25s) * 4, 0, 100)`; 0 if
  the alarm was never activated.
- **Route Selection**:
  `overlap = |recommended ∩ actual nodes| / |recommended|`;
  `penalty = min(40, off_route_node_count * 8)`;
  `score = clamp(overlap*100 - penalty, 0, 100)`.
- **Hazard Avoidance**:
  `score = clamp(100 - unsafe_node_entries*15 - min(40, cumulative_exposure*10), 0, 100)`.
- **Equipment Interaction** (100 if not required): `100` if alarm activated
  else `0`, minus `30` per extinguisher use recorded against a fire with
  `intensity >= 0.5` (discourages fighting a large fire, per the project
  brief).
- **Evacuation Efficiency**: `0` if the session did not end `evacuated`;
  otherwise `score = clamp(100 * (0.5*time_ratio + 0.5*distance_ratio), 0, 100)`
  where `time_ratio = expected_time / max(actual_time, expected_time)`,
  `expected_time = optimal_distance/1.3 + 10s`, and `distance_ratio` is
  defined analogously against the baseline-optimal distance.

`overall = Σ (category_score/100 * category_weight)`.

All inputs (`reaction_time`, `actual_path`, `cumulative_exposure`,
`unsafe_node_entries`, `alarm_activated`, `dangerous_extinguish_attempts`,
`evacuation_time`, `distance_traveled`, `outcome`) come from
`derive_metrics()`, which itself reads only server-replayed events
(`simulation.verify_session`) - never a client-submitted score or exposure
total. Duplicate client events are rejected at ingestion by a
`(session_id, client_event_id)` uniqueness constraint
(`backend/app/models/models.py::SessionEvent`), verified in
`backend/tests/test_api_sessions.py::test_duplicate_events_are_rejected`.

## 7. Benchmark Methodology

`backend/app/core/benchmark.py`. For each of the 6 scenarios, from each of 5
representative start nodes, at 4 fixed sample times (5s/15s/30s/45s into the
scenario's deterministic timeline), both the baseline and hazard-aware router
are run against the **same** simulation state and timed with
`time.perf_counter()`. See `docs/EXPERIMENTAL_RESULTS.md` for the actual
output of this exact procedure.
