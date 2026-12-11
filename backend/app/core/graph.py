"""Loads the single authoritative building navigation graph (assets/building_graph.json),
shared verbatim with the frontend so both sides reason about the same rooms, nodes and edges."""
from __future__ import annotations

import json
import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal

ASSET_PATH = Path(__file__).resolve().parents[3] / "assets" / "building_graph.json"

NodeType = Literal["room", "corridor", "stair", "exit", "assembly"]
EdgeType = Literal["door", "open", "stair"]


@dataclass
class Node:
    id: str
    type: NodeType
    floor: int
    pos: tuple[float, float, float]
    fuel: float = 0.0
    flammable: str = "none"


@dataclass
class Edge:
    id: str
    a: str
    b: str
    type: EdgeType
    base_distance: float


@dataclass
class BuildingGraph:
    nodes: dict[str, Node] = field(default_factory=dict)
    edges: list[Edge] = field(default_factory=list)
    adjacency: dict[str, list[Edge]] = field(default_factory=dict)

    def neighbors(self, node_id: str) -> list[Edge]:
        return self.adjacency.get(node_id, [])

    def other(self, edge: Edge, node_id: str) -> str:
        return edge.b if edge.a == node_id else edge.a

    def distance(self, a: str, b: str) -> float:
        na, nb = self.nodes[a].pos, self.nodes[b].pos
        return math.dist(na, nb)


def parse_building_graph(raw: dict) -> BuildingGraph:
    graph = BuildingGraph()
    room_fuel = {r["id"]: (r["fuel"], r["flammable"]) for r in raw["rooms"]}

    for n in raw["nodes"]:
        fuel, flammable = room_fuel.get(n["id"], (0.0, "none"))
        graph.nodes[n["id"]] = Node(
            id=n["id"],
            type=n["type"],
            floor=n["floor"],
            pos=tuple(n["pos"]),
            fuel=fuel,
            flammable=flammable,
        )

    for e in raw["edges"]:
        na, nb = graph.nodes[e["a"]], graph.nodes[e["b"]]
        base_distance = math.dist(na.pos, nb.pos)
        edge = Edge(id=e["id"], a=e["a"], b=e["b"], type=e["type"], base_distance=base_distance)
        graph.edges.append(edge)
        graph.adjacency.setdefault(e["a"], []).append(edge)
        graph.adjacency.setdefault(e["b"], []).append(edge)

    return graph


def load_building_graph(path: Path = ASSET_PATH) -> BuildingGraph:
    with open(path, "r", encoding="utf-8") as f:
        raw = json.load(f)
    return parse_building_graph(raw)


_CACHED: BuildingGraph | None = None


def get_building_graph() -> BuildingGraph:
    global _CACHED
    if _CACHED is None:
        _CACHED = load_building_graph()
    return _CACHED
