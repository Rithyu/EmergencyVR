"""A* evacuation pathfinding: a conventional shortest-path baseline and the
proposed hazard-aware route, sharing one cost model so the two are directly
comparable.

    Route Cost = Distance Cost + Fire Risk Cost + Smoke Risk Cost + Congestion Cost

Nodes whose fire risk exceeds UNSAFE_FIRE_RISK, or that are explicitly blocked,
are excluded entirely rather than merely penalized. If every candidate exit is
unreachable, the result says so explicitly instead of returning an invalid path.
"""
from __future__ import annotations

import heapq
import math
from dataclasses import dataclass, field

from app.core.graph import BuildingGraph

UNSAFE_FIRE_RISK = 0.75


@dataclass
class HazardWeights:
    distance: float = 1.0
    fire: float = 40.0
    smoke: float = 25.0
    congestion: float = 10.0


@dataclass
class RouteResult:
    reachable: bool
    path: list[str] = field(default_factory=list)
    goal: str | None = None
    total_distance: float = 0.0
    total_cost: float = 0.0
    hazard_exposure: float = 0.0
    unsafe_nodes_avoided: list[str] = field(default_factory=list)
    reason: str | None = None


def _edge_cost(
    graph: BuildingGraph,
    dest_node: str,
    base_distance: float,
    weights: HazardWeights,
    fire_risk,
    smoke_risk,
    congestion,
    hazard_aware: bool,
) -> float:
    cost = base_distance * weights.distance
    if hazard_aware:
        cost += fire_risk.get(dest_node, 0.0) * weights.fire
        cost += smoke_risk.get(dest_node, 0.0) * weights.smoke
        cost += congestion.get(dest_node, 0.0) * weights.congestion
    return cost


def _reachable_unsafe_nodes(
    graph: BuildingGraph, fire_risk: dict[str, float], blocked_nodes: set[str]
) -> set[str]:
    unsafe = {n for n, risk in fire_risk.items() if risk >= UNSAFE_FIRE_RISK}
    return unsafe | blocked_nodes


def _a_star_single_goal(
    graph: BuildingGraph,
    start: str,
    goal: str,
    weights: HazardWeights,
    fire_risk: dict[str, float],
    smoke_risk: dict[str, float],
    congestion: dict[str, float],
    excluded: set[str],
    blocked_edges: set[str],
    hazard_aware: bool,
) -> tuple[list[str], float, float] | None:
    if start in excluded or goal in excluded:
        return None

    def h(node: str) -> float:
        return math.dist(graph.nodes[node].pos, graph.nodes[goal].pos) * weights.distance

    open_set: list[tuple[float, str]] = [(h(start), start)]
    g_score: dict[str, float] = {start: 0.0}
    came_from: dict[str, str] = {}
    hazard_accum: dict[str, float] = {start: 0.0}
    visited: set[str] = set()

    while open_set:
        _, current = heapq.heappop(open_set)
        if current in visited:
            continue
        visited.add(current)
        if current == goal:
            path = [current]
            while current in came_from:
                current = came_from[current]
                path.append(current)
            path.reverse()
            return path, g_score[goal], hazard_accum[goal]

        for edge in graph.neighbors(current):
            if edge.id in blocked_edges:
                continue
            nxt = graph.other(edge, current)
            if nxt in excluded:
                continue
            step_cost = _edge_cost(
                graph, nxt, edge.base_distance, weights, fire_risk, smoke_risk, congestion, hazard_aware
            )
            tentative = g_score[current] + step_cost
            if tentative < g_score.get(nxt, float("inf")):
                g_score[nxt] = tentative
                hazard_accum[nxt] = hazard_accum[current] + fire_risk.get(nxt, 0.0) + smoke_risk.get(nxt, 0.0)
                came_from[nxt] = current
                heapq.heappush(open_set, (tentative + h(nxt), nxt))

    return None


def find_route(
    graph: BuildingGraph,
    start: str,
    goal_ids: list[str],
    fire_risk: dict[str, float] | None = None,
    smoke_risk: dict[str, float] | None = None,
    congestion: dict[str, float] | None = None,
    blocked_edges: set[str] | None = None,
    blocked_nodes: set[str] | None = None,
    weights: HazardWeights | None = None,
    hazard_aware: bool = True,
) -> RouteResult:
    fire_risk = fire_risk or {}
    smoke_risk = smoke_risk or {}
    congestion = congestion or {}
    blocked_edges = blocked_edges or set()
    blocked_nodes = blocked_nodes or set()
    weights = weights or HazardWeights()

    excluded = _reachable_unsafe_nodes(graph, fire_risk, blocked_nodes) if hazard_aware else set(blocked_nodes)
    if start in excluded:
        return RouteResult(reachable=False, reason="Starting location is itself unsafe.")

    best: tuple[list[str], float, float, str] | None = None
    for goal in goal_ids:
        result = _a_star_single_goal(
            graph, start, goal, weights, fire_risk, smoke_risk, congestion, excluded, blocked_edges, hazard_aware
        )
        if result is None:
            continue
        path, cost, hazard = result
        if best is None or cost < best[1]:
            best = (path, cost, hazard, goal)

    if best is None:
        reason = (
            "No safe route exists: all exits are blocked, unreachable, or pass only "
            "through nodes exceeding the unsafe fire-risk threshold."
            if hazard_aware
            else "No route exists: all exits are blocked or unreachable."
        )
        return RouteResult(reachable=False, reason=reason, unsafe_nodes_avoided=sorted(excluded))

    path, cost, hazard, goal = best
    total_distance = sum(graph.distance(path[i], path[i + 1]) for i in range(len(path) - 1))
    return RouteResult(
        reachable=True,
        path=path,
        goal=goal,
        total_distance=total_distance,
        total_cost=cost,
        hazard_exposure=hazard,
        unsafe_nodes_avoided=sorted(excluded),
    )
