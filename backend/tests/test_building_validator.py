import copy

from app.core.building_validator import validate_building_graph

VALID_GRAPH = {
    "floor_height": 4.0,
    "rooms": [
        {"id": "room_a", "name": "Room A", "floor": 0, "rect": [0, 0, 4, 4], "flammable": "low", "fuel": 0.2},
        {"id": "room_b", "name": "Room B", "floor": 0, "rect": [4, 0, 8, 4], "flammable": "high", "fuel": 0.8},
    ],
    "corridors": [],
    "nodes": [
        {"id": "room_a", "type": "room", "floor": 0, "pos": [2, 0, 2]},
        {"id": "room_b", "type": "room", "floor": 0, "pos": [6, 0, 2]},
        {"id": "exit_main", "type": "exit", "floor": 0, "pos": [2, 0, -2]},
        {"id": "assembly", "type": "assembly", "floor": 0, "pos": [2, 0, -10]},
    ],
    "edges": [
        {"id": "e1", "a": "room_a", "b": "room_b", "type": "open"},
        {"id": "e2", "a": "room_a", "b": "exit_main", "type": "door"},
        {"id": "e3", "a": "exit_main", "b": "assembly", "type": "open"},
    ],
}


def test_valid_graph_passes():
    assert validate_building_graph(copy.deepcopy(VALID_GRAPH)) == []


def test_missing_exit_fails():
    raw = copy.deepcopy(VALID_GRAPH)
    raw["nodes"] = [n for n in raw["nodes"] if n["type"] != "exit"]
    raw["edges"] = [e for e in raw["edges"] if e["id"] != "e2"]
    errors = validate_building_graph(raw)
    assert any("exit" in e for e in errors)


def test_missing_assembly_fails():
    raw = copy.deepcopy(VALID_GRAPH)
    raw["nodes"] = [n for n in raw["nodes"] if n["type"] != "assembly"]
    errors = validate_building_graph(raw)
    assert any("assembly" in e for e in errors)


def test_disconnected_node_fails():
    raw = copy.deepcopy(VALID_GRAPH)
    raw["nodes"].append({"id": "isolated", "type": "room", "floor": 0, "pos": [50, 0, 50]})
    errors = validate_building_graph(raw)
    assert any("isolated" in e for e in errors)


def test_duplicate_node_id_fails():
    raw = copy.deepcopy(VALID_GRAPH)
    raw["nodes"].append({"id": "room_a", "type": "room", "floor": 0, "pos": [0, 0, 0]})
    errors = validate_building_graph(raw)
    assert any("Duplicate node id" in e for e in errors)


def test_bad_rect_fails():
    raw = copy.deepcopy(VALID_GRAPH)
    raw["rooms"][0]["rect"] = [4, 0, 0, 4]
    errors = validate_building_graph(raw)
    assert any("rect" in e for e in errors)


def test_edge_referencing_unknown_node_fails():
    raw = copy.deepcopy(VALID_GRAPH)
    raw["edges"].append({"id": "e_bad", "a": "room_a", "b": "ghost", "type": "open"})
    errors = validate_building_graph(raw)
    assert any("ghost" in e for e in errors)


def test_room_and_corridor_sharing_an_id_fails():
    # A real failure mode: reusing one id for both a room entry and a
    # corridor entry breaks the frontend's rendering (duplicate mesh ids),
    # so the validator must reject it up front.
    raw = copy.deepcopy(VALID_GRAPH)
    raw["corridors"] = [{"id": "room_a", "floor": 0, "rect": [0, 0, 4, 4]}]
    errors = validate_building_graph(raw)
    assert any("room_a" in e and "both a room and a corridor" in e for e in errors)
