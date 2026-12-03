"""Lightweight smoke density field: originates at fire sources, diffuses across
graph edges, accumulates, and dissipates. Drives visibility reduction and the
smoke-risk term of the hazard-aware pathfinding cost function."""
from __future__ import annotations

from dataclasses import dataclass, field

from app.core.fire import FireEngine
from app.core.graph import BuildingGraph

OUTDOOR_TYPES = {"exit", "assembly"}


@dataclass
class SmokeEngine:
    graph: BuildingGraph
    density: dict[str, float] = field(default_factory=dict)
    generation_rate: float = 0.35
    diffusion_rate: float = 0.5
    dissipation_rate: float = 0.08

    def __post_init__(self) -> None:
        for node_id in self.graph.nodes:
            self.density.setdefault(node_id, 0.0)

    def step(self, dt: float, fire: FireEngine) -> None:
        generation = {node_id: 0.0 for node_id in self.graph.nodes}
        for source in fire.active_sources():
            generation[source.node_id] = max(
                generation[source.node_id], self.generation_rate * source.intensity
            )

        next_density = dict(self.density)
        for node_id, node in self.graph.nodes.items():
            if node.type in OUTDOOR_TYPES:
                next_density[node_id] = 0.0
                continue
            next_density[node_id] += generation[node_id] * dt
            next_density[node_id] -= self.dissipation_rate * next_density[node_id] * dt

        for edge in self.graph.edges:
            a_type, b_type = self.graph.nodes[edge.a].type, self.graph.nodes[edge.b].type
            if a_type in OUTDOOR_TYPES or b_type in OUTDOOR_TYPES:
                continue
            diff = self.density[edge.a] - self.density[edge.b]
            flow = self.diffusion_rate * diff * dt
            next_density[edge.a] -= flow
            next_density[edge.b] += flow

        for node_id in next_density:
            next_density[node_id] = max(0.0, min(1.0, next_density[node_id]))

        self.density = next_density

    def visibility_at(self, node_id: str) -> float:
        """1.0 = clear, 0.0 = fully obscured."""
        return max(0.0, 1.0 - self.density.get(node_id, 0.0))

    def risk_at(self, node_id: str) -> float:
        return self.density.get(node_id, 0.0)
