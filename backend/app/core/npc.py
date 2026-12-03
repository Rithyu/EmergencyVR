"""Lightweight agent-based occupant simulation. Each NPC walks its shortest
known route toward the nearest exit and contributes to corridor congestion,
which in turn feeds back into the hazard-aware cost function. This is a
simplified crowd model: NPCs do not negotiate space with each other and do not
run their own hazard-aware search (see LIMITATIONS.md) - they just avoid nodes
that become blocked and re-route with the same baseline pathfinder."""
from __future__ import annotations

from dataclasses import dataclass, field

from app.core.graph import BuildingGraph
from app.core.pathfinding import HazardWeights, find_route

NODE_CAPACITY = 3.0


@dataclass
class NPC:
    id: str
    node_id: str
    path: list[str] = field(default_factory=list)
    progress: float = 0.0
    speed: float = 1.3
    evacuated: bool = False


@dataclass
class NPCEngine:
    graph: BuildingGraph
    exit_ids: list[str]
    npcs: dict[str, NPC] = field(default_factory=dict)
    congestion: dict[str, float] = field(default_factory=dict)

    def spawn(self, node_id: str, count: int) -> None:
        for i in range(count):
            npc_id = f"npc-{len(self.npcs) + 1}"
            npc = NPC(id=npc_id, node_id=node_id)
            self._replan(npc, blocked_edges=set())
            self.npcs[npc_id] = npc

    def _replan(self, npc: NPC, blocked_edges: set[str]) -> None:
        result = find_route(
            self.graph, npc.node_id, self.exit_ids, blocked_edges=blocked_edges, hazard_aware=False
        )
        npc.path = result.path if result.reachable else []
        npc.progress = 0.0

    def step(self, dt: float, blocked_edges: set[str]) -> None:
        for npc in self.npcs.values():
            if npc.evacuated:
                continue
            if not npc.path or len(npc.path) < 2:
                self._replan(npc, blocked_edges)
                if not npc.path:
                    continue
            a, b = npc.path[0], npc.path[1]
            edge = next((e for e in self.graph.neighbors(a) if self.graph.other(e, a) == b), None)
            if edge is None or edge.id in blocked_edges:
                self._replan(npc, blocked_edges)
                continue
            npc.progress += npc.speed * dt
            if npc.progress >= edge.base_distance:
                npc.node_id = b
                npc.path.pop(0)
                npc.progress = 0.0
                if npc.node_id in self.exit_ids:
                    npc.evacuated = True

        counts: dict[str, int] = {}
        for npc in self.npcs.values():
            if not npc.evacuated:
                counts[npc.node_id] = counts.get(npc.node_id, 0) + 1
        self.congestion = {node_id: min(1.0, count / NODE_CAPACITY) for node_id, count in counts.items()}

    def evacuated_count(self) -> int:
        return sum(1 for n in self.npcs.values() if n.evacuated)
