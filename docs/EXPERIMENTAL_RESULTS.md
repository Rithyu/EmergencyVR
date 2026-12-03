# Experimental Results

These are the **actual, unedited** output of running
`backend/run_benchmark.py` against this repository's code
(commit at time of writing), written to `benchmarks/results.json`. The
methodology is described in `docs/ALGORITHMS.md` §7. Nothing below is
projected, estimated, or adjusted for presentation.

## Procedure

6 scenarios × 5 start nodes × 4 sample times (5s/15s/30s/45s into each
scenario's deterministic, seeded timeline) = **120 samples**. At each sample,
both the baseline (static shortest-path) and proposed (hazard-aware A*)
router are run against the identical simulation state and timed.

## Summary

| Metric | Value |
|---|---|
| Total samples | 120 |
| Baseline reachable rate | 98.3% |
| Hazard-aware reachable rate | 95.8% |
| No-safe-route samples (hazard-aware correctly refuses a path) | 5 / 120 (4.2%) |
| Avg. baseline unsafe-node count on its chosen path | 0.025 |
| Avg. hazard exposure, baseline path | 0.314 |
| Avg. hazard exposure, hazard-aware path (where reachable) | 0.284 |
| Avg. distance delta (hazard-aware − baseline) | 0.0 m |
| Avg. baseline execution time | 0.165 ms |
| Avg. hazard-aware execution time | 0.147 ms |

## What these numbers actually show

**Primary demonstrated benefit: correct refusal, not detour, in this
benchmark run.** In every one of the 115 samples where both algorithms found
a route, **they returned the identical path** (0 samples with any distance or
per-path exposure difference). The entire difference between the two
averages above comes from the 5 samples where the hazard-aware router
reported `reachable = False` ("no safe route") while the baseline algorithm,
which has no concept of safety, still returned *a* path - sometimes starting
from a node the hazard-aware router correctly recognizes as already unsafe
(fire intensity ≥ 0.75), e.g.:

```
scenario: blocked_exit, start_node: classroom_g1, t=15s
  baseline:     path returned, distance=38.3m, exposure=1.33
  hazard-aware: reachable=False, reason="Starting location is itself unsafe."
```

This is the honest, reported result of this specific benchmark configuration
(these 6 scenarios, these 5 start nodes, these 4 sample times): **no sample
exercised a case where a mid-route node became unsafe while a reachable
detour of different length existed.** That is a property of this benchmark's
sampling (a small, 25-node building graph with limited route diversity, and
only 4 relatively coarse sample times per scenario), not evidence that the
hazard-aware algorithm cannot produce a longer-but-safer route - it can and
does, demonstrated directly and deterministically in unit tests with injected
hazard conditions:

- `backend/tests/test_pathfinding.py::test_hazard_aware_prefers_safer_over_shorter_route`
  - injecting `fire_risk = {"exit_a": 0.95}` forces the router to take a
    longer path to `exit_b` instead (`hazard_aware.total_distance >
    baseline.total_distance` is asserted and passes).
- `backend/tests/test_pathfinding.py::test_blocked_edge_forces_alternative_route`
  - blocking the main exit's edge forces a reroute to the side exit.
- `frontend/tests/unit/pathfinding.test.ts` asserts the same behaviour in the
  TypeScript port.

**A real, measured, if modest, numeric result: the no-safe-route check
itself.** 4.2% of sampled (scenario, start node, time) combinations reached a
point where every exit was either unreachable or passed only through nodes at
or above the unsafe fire-risk threshold. The baseline algorithm has no
mechanism to detect this and will silently return a path through a node the
hazard model considers unsafe to cross; the proposed algorithm reports it
explicitly instead. This is the novelty's most load-bearing, benchmark-backed
claim: **not** "always finds a shorter-but-equally-safe route" and **not**
"always finds a measurably longer-but-safer route" in this specific sampling,
but "never silently returns a route through a node the hazard model flags as
unsafe, and says so when no such route exists."

**Execution time:** both algorithms run in well under a millisecond
(0.147–0.165 ms average) on this 25-node graph, confirming route
recalculation is not a performance concern at this building scale; this does
not generalize to arbitrarily large graphs.

## Reproducing this

```bash
cd backend
.venv/Scripts/python.exe run_benchmark.py   # Windows
.venv/bin/python run_benchmark.py           # macOS/Linux
```

Because every scenario has a fixed `seed` and the simulation is
deterministic given that seed (no `random` calls in the fire/smoke/pathfinding
core), re-running this script reproduces the same numbers above exactly.

## Not evaluated here

Rendering frame rate and simulation-update performance under load were not
captured as a formal automated benchmark in this iteration (see
`docs/LIMITATIONS.md`) - manual testing during development did not surface
dropped-frame issues on the development machine, but this is not a measured,
reportable result and is not presented as one.
