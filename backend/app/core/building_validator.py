"""Structural validation for a user-uploaded building graph JSON, before it is
accepted as a custom map. Mirrors the shape app/core/graph.py expects, plus
the extra guarantees the simulation/pathfinding core relies on implicitly
(at least one exit, at least one assembly point, every node reachable)."""
from __future__ import annotations

ALLOWED_NODE_TYPES = {"room", "corridor", "stair", "exit", "assembly"}
ALLOWED_EDGE_TYPES = {"door", "open", "stair"}
ALLOWED_FLAMMABLE = {"none", "low", "medium", "high"}


def validate_building_graph(raw: dict) -> list[str]:
    errors: list[str] = []

    if not isinstance(raw, dict):
        return ["Top-level graph must be a JSON object."]

    floor_height = raw.get("floor_height")
    if not isinstance(floor_height, (int, float)) or floor_height <= 0:
        errors.append("floor_height must be a positive number.")

    rooms = raw.get("rooms")
    nodes = raw.get("nodes")
    edges = raw.get("edges")
    corridors = raw.get("corridors", [])

    if not isinstance(rooms, list) or len(rooms) == 0:
        errors.append("rooms must be a non-empty list.")
        rooms = []
    if not isinstance(nodes, list) or len(nodes) == 0:
        errors.append("nodes must be a non-empty list.")
        nodes = []
    if not isinstance(edges, list):
        errors.append("edges must be a list.")
        edges = []
    if not isinstance(corridors, list):
        errors.append("corridors must be a list if present.")
        corridors = []

    room_ids: set[str] = set()
    for i, r in enumerate(rooms):
        if not isinstance(r, dict):
            errors.append(f"rooms[{i}] must be an object.")
            continue
        rid = r.get("id")
        if not isinstance(rid, str) or not rid:
            errors.append(f"rooms[{i}] is missing a valid string id.")
            continue
        if rid in room_ids:
            errors.append(f"Duplicate room id: {rid!r}.")
        room_ids.add(rid)

        floor = r.get("floor")
        if not isinstance(floor, int) or floor < 0:
            errors.append(f"Room {rid!r}: floor must be a non-negative integer.")

        rect = r.get("rect")
        if not (isinstance(rect, list) and len(rect) == 4 and all(isinstance(v, (int, float)) for v in rect)):
            errors.append(f"Room {rid!r}: rect must be [x0, z0, x1, z1].")
        else:
            x0, z0, x1, z1 = rect
            if x1 <= x0 or z1 <= z0:
                errors.append(f"Room {rid!r}: rect must have x1 > x0 and z1 > z0.")

        fuel = r.get("fuel", 0.0)
        if not isinstance(fuel, (int, float)) or not (0.0 <= fuel <= 1.0):
            errors.append(f"Room {rid!r}: fuel must be between 0 and 1.")

        flammable = r.get("flammable", "none")
        if flammable not in ALLOWED_FLAMMABLE:
            errors.append(f"Room {rid!r}: flammable must be one of {sorted(ALLOWED_FLAMMABLE)}.")

    for i, c in enumerate(corridors):
        if not isinstance(c, dict):
            errors.append(f"corridors[{i}] must be an object.")
            continue
        cid = c.get("id")
        if isinstance(cid, str) and cid in room_ids:
            errors.append(
                f"Id {cid!r} is used by both a room and a corridor - each must have its own id "
                "(a corridor shares the id of its matching 'corridor'-type node, but never a room's)."
            )
        rect = c.get("rect")
        if not (isinstance(rect, list) and len(rect) == 4 and all(isinstance(v, (int, float)) for v in rect)):
            errors.append(f"corridors[{i}] ({c.get('id')!r}): rect must be [x0, z0, x1, z1].")

    node_ids: set[str] = set()
    node_types: dict[str, str] = {}
    adjacency: dict[str, set[str]] = {}
    for i, n in enumerate(nodes):
        if not isinstance(n, dict):
            errors.append(f"nodes[{i}] must be an object.")
            continue
        nid = n.get("id")
        if not isinstance(nid, str) or not nid:
            errors.append(f"nodes[{i}] is missing a valid string id.")
            continue
        if nid in node_ids:
            errors.append(f"Duplicate node id: {nid!r}.")
        node_ids.add(nid)
        adjacency.setdefault(nid, set())

        ntype = n.get("type")
        if ntype not in ALLOWED_NODE_TYPES:
            errors.append(f"Node {nid!r}: type must be one of {sorted(ALLOWED_NODE_TYPES)}.")
        else:
            node_types[nid] = ntype

        floor = n.get("floor")
        if not isinstance(floor, int) or floor < 0:
            errors.append(f"Node {nid!r}: floor must be a non-negative integer.")

        pos = n.get("pos")
        if not (isinstance(pos, list) and len(pos) == 3 and all(isinstance(v, (int, float)) for v in pos)):
            errors.append(f"Node {nid!r}: pos must be [x, y, z].")

    for i, e in enumerate(edges):
        if not isinstance(e, dict):
            errors.append(f"edges[{i}] must be an object.")
            continue
        a, b = e.get("a"), e.get("b")
        etype = e.get("type")
        if etype not in ALLOWED_EDGE_TYPES:
            errors.append(f"edges[{i}] ({e.get('id')!r}): type must be one of {sorted(ALLOWED_EDGE_TYPES)}.")
        if a not in node_ids:
            errors.append(f"edges[{i}] ({e.get('id')!r}): endpoint a={a!r} is not a known node id.")
        if b not in node_ids:
            errors.append(f"edges[{i}] ({e.get('id')!r}): endpoint b={b!r} is not a known node id.")
        if a in node_ids and b in node_ids:
            adjacency[a].add(b)
            adjacency[b].add(a)

    exit_ids = [nid for nid, t in node_types.items() if t == "exit"]
    assembly_ids = [nid for nid, t in node_types.items() if t == "assembly"]
    if not exit_ids:
        errors.append("The graph must have at least one node of type 'exit'.")
    if not assembly_ids:
        errors.append("The graph must have at least one node of type 'assembly'.")

    if node_ids and exit_ids:
        unreachable = _unreachable_from_any(adjacency, node_ids, exit_ids)
        if unreachable:
            errors.append(
                "These nodes have no path to any exit: " + ", ".join(sorted(unreachable)) + "."
            )

    return errors


def _unreachable_from_any(adjacency: dict[str, set[str]], all_nodes: set[str], goal_ids: list[str]) -> set[str]:
    """BFS backwards from every goal over the undirected adjacency; nodes never
    visited can't reach any goal."""
    visited: set[str] = set()
    frontier: list[str] = [g for g in goal_ids if g in adjacency]
    visited.update(frontier)
    while frontier:
        nxt: list[str] = []
        for node in frontier:
            for neighbor in adjacency.get(node, ()):
                if neighbor not in visited:
                    visited.add(neighbor)
                    nxt.append(neighbor)
        frontier = nxt
    return all_nodes - visited
