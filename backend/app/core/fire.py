"""Educational fire propagation model.

This is NOT a computational-fluid-dynamics model and makes no claim of physical
accuracy. It is a graph-based heat/intensity diffusion model intended to drive
training scenarios: each FireSource grows while fuel remains, radiates heat to
nearby graph nodes with distance decay, and can ignite adjacent flammable rooms.
"""
from __future__ import annotations

import heapq
from dataclasses import dataclass, field

from app.core.graph import BuildingGraph

IGNITION_THRESHOLD = 0.55
MAX_AUTO_SOURCES = 6


@dataclass
class FireSource:
    id: str
    node_id: str
    intensity: float = 0.15
    growth_rate: float = 0.08
    fuel: float = 0.6
    consumption_rate: float = 0.05
    influence_radius: float = 14.0
    ventilation: float = 1.0
    active: bool = True

    def step(self, dt: float) -> None:
        if not self.active:
            return
        if self.fuel <= 0:
            self.intensity = max(0.0, self.intensity - 0.25 * dt)
            if self.intensity <= 0.001:
                self.active = False
            return
        growth = self.growth_rate * self.ventilation * dt
        self.intensity = min(1.0, self.intensity + growth)
        self.fuel = max(0.0, self.fuel - self.consumption_rate * self.intensity * dt)


def _dijkstra_within(graph: BuildingGraph, origin: str, max_distance: float) -> dict[str, float]:
    """Shortest graph-distance from origin to every node within max_distance (meters)."""
    dist: dict[str, float] = {origin: 0.0}
    pq: list[tuple[float, str]] = [(0.0, origin)]
    while pq:
        d, node = heapq.heappop(pq)
        if d > dist.get(node, float("inf")):
            continue
        for edge in graph.neighbors(node):
            nxt = graph.other(edge, node)
            nd = d + edge.base_distance
            if nd > max_distance:
                continue
            if nd < dist.get(nxt, float("inf")):
                dist[nxt] = nd
                heapq.heappush(pq, (nd, nxt))
    return dist


@dataclass
class FireEngine:
    graph: BuildingGraph
    sources: dict[str, FireSource] = field(default_factory=dict)
    node_intensity: dict[str, float] = field(default_factory=dict)
    _next_id: int = 0

    def add_source(self, node_id: str, **kwargs) -> FireSource:
        self._next_id += 1
        source = FireSource(id=f"fire-{self._next_id}", node_id=node_id, **kwargs)
        self.sources[source.id] = source
        return source

    def active_sources(self) -> list[FireSource]:
        return [s for s in self.sources.values() if s.active]

    def step(self, dt: float, allow_spread: bool = True) -> None:
        for source in list(self.sources.values()):
            source.step(dt)

        node_intensity: dict[str, float] = {}
        for source in self.active_sources():
            distances = _dijkstra_within(self.graph, source.node_id, source.influence_radius)
            for node_id, dist in distances.items():
                falloff = max(0.0, 1.0 - dist / source.influence_radius)
                contribution = source.intensity * falloff
                node_intensity[node_id] = max(node_intensity.get(node_id, 0.0), contribution)
        self.node_intensity = node_intensity

        if allow_spread and len(self.active_sources()) < MAX_AUTO_SOURCES:
            ignited_at = {s.node_id for s in self.active_sources()}
            for node_id, intensity in list(node_intensity.items()):
                if node_id in ignited_at:
                    continue
                node = self.graph.nodes[node_id]
                if node.fuel > 0 and intensity >= IGNITION_THRESHOLD:
                    self.add_source(node_id, intensity=0.2, fuel=node.fuel)

    def risk_at(self, node_id: str) -> float:
        return self.node_intensity.get(node_id, 0.0)
