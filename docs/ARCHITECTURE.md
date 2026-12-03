# Architecture

## Overview

The system has two cooperating halves that share one data source
(`assets/building_graph.json`) and one algorithmic model (ported twice,
deliberately - see "Why two implementations" below):

- **Frontend** (React + TypeScript + Three.js/React Three Fiber): renders the
  3D building, runs the player controller, and runs a live, fixed-timestep
  copy of the fire/smoke/NPC/pathfinding simulation so gameplay feels
  immediate (60fps) with no network round-trip per frame.
- **Backend** (FastAPI + SQLAlchemy/SQLite): owns scenario definitions,
  persistence, and is the **sole authority for scoring**. It never trusts a
  number computed by the client.

```mermaid
flowchart LR
    subgraph Browser [Frontend - React / Three.js]
        UI[Pages: Dashboard, Scenario Select,\nSimulation, Analysis, Replay, Research, Settings]
        SIM[Client simulation:\nfire.ts, smoke.ts, npc.ts, pathfinding.ts]
        REND[Three.js / React Three Fiber\nBuilding, NPCs, Fire & Smoke, Player, VR]
        UI --> SIM --> REND
    end

    subgraph Server [Backend - FastAPI]
        API[API routes]
        CORE[Simulation core:\nfire.py, smoke.py, pathfinding.py,\nscenario.py, npc.py, adaptive_difficulty.py,\nassessment.py, simulation.py, benchmark.py]
        DB[(SQLite via SQLAlchemy)]
        API --> CORE
        API --> DB
    end

    GRAPH[(assets/building_graph.json\nsingle source of truth)]

    GRAPH --> SIM
    GRAPH --> CORE
    Browser <-- REST (events, movement, scenarios, assessment, replay, benchmarks) --> Server
```

## Why two implementations of the simulation model

A browser-rendered first-person 3D trainer needs player movement, collision
and hazard visuals to update every frame with no perceptible latency. Routing
every tick through HTTP would make the experience sluggish and is not how
real-time 3D applications are built. At the same time, a training platform
whose score a trainee could manipulate by editing client-side JavaScript would
be worthless for assessment.

The resolution used here: **the client-side TypeScript simulation
(`frontend/src/simulation/*`, `frontend/src/navigation/pathfinding.ts`) is a
line-for-line structural port of the backend's Python simulation
(`backend/app/core/*`)** - same cost formulas, same thresholds, same
scenario data (fetched from `GET /api/scenarios/{id}/full`, not duplicated by
hand). The client version drives what the trainee sees and experiences. It is
*not* trusted for scoring.

Instead, the client records only two raw logs during a session:

- a **movement log**: `(timestamp, node_id)` samples of which graph node the
  trainee occupies over time (`src/stores/simulationStore.ts`,
  `recordMovementIfMoved`);
- an **interaction log**: `(timestamp, kind, payload)` for alarm activation,
  extinguisher use, etc. (`recordInteraction`).

These are batched and POSTed to `/api/sessions/{id}/events` and
`/api/sessions/{id}/movement`. When the session completes, the backend's
`simulation.verify_session()` **replays the scenario from scratch, from its
own seed**, stepping its own fire/smoke/NPC engines forward in fixed
0.5s increments, and at each step samples the hazard risk at the trainee's
*reported* node itself - it does not accept a hazard-exposure number from the
client at all. `assessment.derive_metrics()` and `assessment.score_session()`
then compute the score from that server-derived event stream. A tampered
client can change what a trainee sees, but cannot inflate its own score,
because the score is recomputed from raw position/time data against an
independently-run simulation.

The two implementations can, in principle, drift. They are kept aligned by:
sharing the same JSON scenario parameters and nav graph, unit tests on both
sides asserting the same qualitative behaviours (see
`backend/tests/test_pathfinding.py` and
`frontend/tests/unit/pathfinding.test.ts`), and documenting every formula once
in `docs/ALGORITHMS.md` that both implementations must match. This is a
deliberate, documented trade-off - see `docs/LIMITATIONS.md`.

## Session lifecycle

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant BE as Backend API
    participant DB as SQLite

    FE->>BE: GET /scenarios/{id}/full
    FE->>BE: POST /sessions (trainee, scenario, start_node)
    BE->>DB: create TrainingSession
    BE-->>FE: session id, seed, initial hazard-aware route

    loop every frame (client-only)
        FE->>FE: step fire/smoke/npc, recompute route, render
    end

    loop every ~2s
        FE->>BE: POST /sessions/{id}/events (interactions)
        FE->>BE: POST /sessions/{id}/movement (position samples)
        BE->>DB: insert rows (duplicate client_event_id rejected)
    end

    FE->>BE: POST /sessions/{id}/complete (outcome)
    BE->>BE: verify_session() replays scenario from seed
    BE->>BE: derive_metrics() + score_session()
    BE->>DB: store AssessmentResult
    BE-->>FE: AssessmentOut (score, categories, recommendations)

    FE->>BE: GET /sessions/{id}/replay
    BE->>BE: run_timeline() recomputes full hazard timeline
    BE-->>FE: movement + events + hazard_timeline + recommended_path
```

## Fire/smoke/hazard data flow

```mermaid
flowchart TD
    FS[FireSource: intensity, fuel, growth_rate] -->|graph-distance falloff| FI[Node fire intensity field]
    FI -->|ignition threshold + fuel>0| FS
    FI --> SM[SmokeEngine: generation + diffusion + dissipation]
    SM --> SD[Node smoke density field]
    FI --> COST[Hazard-aware A* cost function]
    SD --> COST
    NPC[NPCEngine congestion] --> COST
    BLOCK[Scheduled block_edge events] --> COST
    COST --> ROUTE[Recommended route / no-safe-route result]
```

## Module map

| Layer | Backend | Frontend |
|---|---|---|
| Nav graph | `app/core/graph.py` | `src/navigation/graph.ts` |
| Fire | `app/core/fire.py` | `src/simulation/fire.ts` |
| Smoke | `app/core/smoke.py` | `src/simulation/smoke.ts` |
| NPC/congestion | `app/core/npc.py` | `src/simulation/npc.ts` |
| Pathfinding | `app/core/pathfinding.py` | `src/navigation/pathfinding.ts` |
| Scenario config | `app/core/scenario.py` | fetched via API, not duplicated |
| Adaptive difficulty | `app/core/adaptive_difficulty.py` | n/a (server-only, fetched) |
| Assessment/scoring | `app/core/assessment.py` | n/a (server-only, authoritative) |
| Fixed-timestep driver / replay | `app/core/simulation.py` | `src/stores/simulationStore.ts` |
| Benchmark suite | `app/core/benchmark.py` | n/a (server-only) |
| Persistence | `app/models`, `app/database` | n/a |
| API | `app/api/*` | `src/services/api.ts` |
| 3D geometry | n/a | `src/rendering/buildingGeometry.ts`, `src/components/scene/*` |

## Database schema

```mermaid
erDiagram
    TraineeProfile ||--o{ TrainingSession : has
    TraineeProfile ||--o| UserPreference : has
    TraineeProfile ||--o{ DifficultyHistory : has
    TrainingSession ||--o{ SessionEvent : logs
    TrainingSession ||--o{ MovementSample : logs
    TrainingSession ||--o| AssessmentResult : produces
    BenchmarkResult {
        int id
        datetime created_at
        json rows
        json summary
    }
```

## Performance strategy

- Walls and staircase steps are rendered as **instanced meshes** (one draw
  call each) via `@react-three/drei`'s `<Instances>`.
- Particle counts, shadow resolution and draw distance scale with the
  Low/Medium/High graphics preset (`src/stores/settingsStore.ts`); simulation
  correctness never depends on this setting.
- The simulation update uses a fixed timestep decoupled from the render
  frame rate on both sides (`FIXED_DT` in `simulation.py` /
  `simulationStore.ts`), so hazard growth rate is identical regardless of
  frame rate.
- Pathfinding re-runs only from the trainee's current node each tick (not a
  full all-pairs recompute), and A* is bounded by the building's small graph
  (25 nodes), keeping it sub-millisecond - see
  `docs/EXPERIMENTAL_RESULTS.md` for measured execution time.
