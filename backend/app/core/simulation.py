"""The authoritative fixed-timestep simulation engine.

Rendering (the browser) runs its own copy of this same model for a smooth,
responsive 60fps training session - see frontend/src/simulation. But nothing
that affects a trainee's score is trusted from the client: the server replays
the scenario deterministically from its seed and the trainee's raw movement
log (node + timestamp) and interaction log (kind + timestamp), and samples
hazard exposure itself at each tick. This is what derive_metrics/score_session
actually score against. See ARCHITECTURE.md for the rationale.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from app.core.fire import FireEngine
from app.core.graph import BuildingGraph, get_building_graph
from app.core.npc import NPCEngine
from app.core.pathfinding import HazardWeights, RouteResult, find_route
from app.core.scenario import ScenarioConfig
from app.core.smoke import SmokeEngine

FIXED_DT = 0.5


def exit_ids(graph: BuildingGraph) -> list[str]:
    return [n.id for n in graph.nodes.values() if n.type == "exit"]


def goal_ids(graph: BuildingGraph) -> list[str]:
    return [n.id for n in graph.nodes.values() if n.type == "assembly"]


@dataclass
class TickSnapshot:
    t: float
    fire_intensity: dict[str, float]
    smoke_density: dict[str, float]
    congestion: dict[str, float]
    blocked_edges: set[str]
    recommended_route: RouteResult


@dataclass
class ScenarioRun:
    graph: BuildingGraph
    fire: FireEngine
    smoke: SmokeEngine
    npcs: NPCEngine
    blocked_edges: set[str] = field(default_factory=set)
    t: float = 0.0

    @classmethod
    def start(cls, scenario: ScenarioConfig, graph: BuildingGraph | None = None) -> "ScenarioRun":
        graph = graph or get_building_graph()
        fire = FireEngine(graph=graph)
        for spec in scenario.fire_sources:
            fire.add_source(
                spec.node_id,
                intensity=spec.intensity,
                growth_rate=spec.growth_rate,
                fuel=spec.fuel,
                influence_radius=spec.influence_radius,
            )
        smoke = SmokeEngine(graph=graph, generation_rate=scenario.smoke_generation_rate)
        npcs = NPCEngine(graph=graph, exit_ids=exit_ids(graph))
        if scenario.npc_count:
            npcs.spawn(scenario.npc_spawn_node, scenario.npc_count)
        return cls(graph=graph, fire=fire, smoke=smoke, npcs=npcs)

    def apply_scheduled_events(self, scenario: ScenarioConfig) -> None:
        for ev in scenario.scheduled_events:
            if ev.time_s <= self.t:
                if ev.kind == "block_edge":
                    self.blocked_edges.add(ev.params["edge_id"])
                elif ev.kind == "unblock_edge":
                    self.blocked_edges.discard(ev.params["edge_id"])

    def step(self, scenario: ScenarioConfig, dt: float = FIXED_DT) -> None:
        self.t += dt
        self.apply_scheduled_events(scenario)
        self.fire.step(dt)
        self.smoke.step(dt, self.fire)
        self.npcs.step(dt, self.blocked_edges)

    def route_from(self, start_node: str, weights: HazardWeights | None = None) -> RouteResult:
        return find_route(
            self.graph,
            start_node,
            goal_ids(self.graph),
            fire_risk=self.fire.node_intensity,
            smoke_risk=self.smoke.density,
            congestion=self.npcs.congestion,
            blocked_edges=self.blocked_edges,
            weights=weights,
            hazard_aware=True,
        )

    def baseline_route_from(self, start_node: str) -> RouteResult:
        return find_route(self.graph, start_node, goal_ids(self.graph), blocked_edges=self.blocked_edges, hazard_aware=False)


def run_timeline(
    scenario: ScenarioConfig, duration_s: float, start_node: str, graph: BuildingGraph | None = None
) -> list[TickSnapshot]:
    """Precomputes the full deterministic hazard timeline for a scenario - used by the
    replay/heatmap page and the benchmark suite. Reproducible for a given scenario+seed
    because every model parameter comes from the scenario config, not randomness."""
    run = ScenarioRun.start(scenario, graph=graph)
    snapshots: list[TickSnapshot] = []
    steps = int(duration_s / FIXED_DT)
    for _ in range(steps):
        run.step(scenario)
        route = run.route_from(start_node)
        snapshots.append(
            TickSnapshot(
                t=run.t,
                fire_intensity=dict(run.fire.node_intensity),
                smoke_density=dict(run.smoke.density),
                congestion=dict(run.npcs.congestion),
                blocked_edges=set(run.blocked_edges),
                recommended_route=route,
            )
        )
    return snapshots


def verify_session(
    scenario: ScenarioConfig,
    movement_log: list[dict],
    interaction_log: list[dict],
    start_node: str,
    graph: BuildingGraph | None = None,
) -> tuple[list[dict], list[str], float]:
    """Replays the scenario deterministically and samples hazard exposure at the
    trainee's reported node/timestamp - the server-authoritative source of truth for
    scoring. Returns (derived events, final recommended path, optimal baseline distance)."""
    run = ScenarioRun.start(scenario, graph=graph)
    movement_log = sorted(movement_log, key=lambda m: m["t"])
    events: list[dict] = [{"timestamp_s": 0.0, "kind": "session_start", "payload": {}}]

    move_idx = 0
    current_node = start_node
    last_route: RouteResult | None = None

    max_t = max(
        [m["t"] for m in movement_log] + [i["t"] for i in interaction_log] + [0.0]
    )
    steps = int(max_t / FIXED_DT) + 2

    for _ in range(steps):
        run.step(scenario)
        while move_idx < len(movement_log) and movement_log[move_idx]["t"] <= run.t:
            current_node = movement_log[move_idx]["node_id"]
            events.append({"timestamp_s": run.t, "kind": "node_entered", "payload": {"node_id": current_node}})
            move_idx += 1

        fire_risk = run.fire.risk_at(current_node)
        smoke_risk = run.smoke.risk_at(current_node)
        events.append(
            {
                "timestamp_s": run.t,
                "kind": "hazard_exposure_tick",
                "payload": {"node_id": current_node, "fire_risk": fire_risk, "smoke_risk": smoke_risk},
            }
        )
        last_route = run.route_from(current_node)

    for ia in interaction_log:
        events.append({"timestamp_s": ia["t"], "kind": ia["kind"], "payload": ia.get("payload", {})})

    optimal = run.baseline_route_from(start_node)
    recommended_path = last_route.path if last_route and last_route.reachable else []
    optimal_distance = optimal.total_distance if optimal.reachable else 0.0
    return events, recommended_path, optimal_distance
