SMALL_GRAPH = {
    "floor_height": 4.0,
    "rooms": [
        {"id": "office", "name": "Office", "floor": 0, "rect": [0, 0, 6, 6], "flammable": "high", "fuel": 0.7},
        {"id": "hall", "name": "Hallway", "floor": 0, "rect": [6, 0, 10, 6], "flammable": "none", "fuel": 0.0},
    ],
    "corridors": [],
    "nodes": [
        {"id": "office", "type": "room", "floor": 0, "pos": [3, 0, 3]},
        {"id": "hall", "type": "room", "floor": 0, "pos": [8, 0, 3]},
        {"id": "exit_main", "type": "exit", "floor": 0, "pos": [10, 0, 3]},
        {"id": "assembly", "type": "assembly", "floor": 0, "pos": [14, 0, 3]},
    ],
    "edges": [
        {"id": "e1", "a": "office", "b": "hall", "type": "door", "door_pos": [6, 0, 3]},
        {"id": "e2", "a": "hall", "b": "exit_main", "type": "door", "door_pos": [10, 0, 3]},
        {"id": "e3", "a": "exit_main", "b": "assembly", "type": "open"},
    ],
}


def _create_trainee(client, name="Owner"):
    resp = client.post("/api/trainees", json={"name": name})
    assert resp.status_code == 200
    return resp.json()["id"]


def test_validate_rejects_broken_graph(client):
    broken = {**SMALL_GRAPH, "nodes": [n for n in SMALL_GRAPH["nodes"] if n["type"] != "exit"]}
    resp = client.post("/api/buildings/validate", json={"graph": broken})
    assert resp.status_code == 200
    body = resp.json()
    assert body["valid"] is False
    assert any("exit" in e for e in body["errors"])


def test_validate_accepts_good_graph(client):
    resp = client.post("/api/buildings/validate", json={"graph": SMALL_GRAPH})
    assert resp.status_code == 200
    body = resp.json()
    assert body["valid"] is True
    assert body["errors"] == []
    assert body["room_count"] == 2
    assert body["exit_count"] == 1
    assert body["assembly_count"] == 1


def test_create_building_rejects_invalid_graph(client):
    broken = {**SMALL_GRAPH, "nodes": []}
    resp = client.post("/api/buildings", json={"name": "Broken", "description": "", "graph": broken})
    assert resp.status_code == 400


def test_full_custom_building_lifecycle(client):
    resp = client.post("/api/buildings", json={"name": "My Office", "description": "A small test office", "graph": SMALL_GRAPH})
    assert resp.status_code == 200
    building = resp.json()
    building_id = building["id"]
    assert building["is_builtin"] is False
    assert building["room_count"] == 2
    assert any(r["id"] == "office" for r in building["rooms"])

    resp = client.get("/api/buildings")
    assert resp.status_code == 200
    listed = resp.json()
    assert any(b["id"] == building_id for b in listed)
    assert any(b["id"] == "default" for b in listed)

    resp = client.get(f"/api/buildings/{building_id}")
    assert resp.status_code == 200
    assert resp.json()["graph"]["rooms"][0]["id"] == "office"

    resp = client.post(
        f"/api/buildings/{building_id}/scenarios",
        json={
            "name": "Office Fire Drill",
            "difficulty": "intermediate",
            "guided": True,
            "objectives": ["Evacuate safely"],
            "estimated_minutes": 4,
            "fire_sources": [{"node_id": "office", "intensity": 0.2, "growth_rate": 0.05, "fuel": 0.7}],
            "npc_count": 0,
            "npc_spawn_node": "hall",
            "smoke_generation_rate": 0.3,
            "requires_equipment_interaction": False,
        },
    )
    assert resp.status_code == 200
    scenario = resp.json()
    scenario_id = scenario["id"]
    assert scenario["building_id"] == building_id
    assert scenario["fire_source_count"] == 1

    resp = client.get(f"/api/buildings/{building_id}/scenarios")
    assert resp.status_code == 200
    assert any(s["id"] == scenario_id for s in resp.json())

    resp = client.get(f"/api/scenarios/{scenario_id}/full")
    assert resp.status_code == 200
    assert resp.json()["npc_spawn_node"] == "hall"

    trainee_id = _create_trainee(client)
    resp = client.post("/api/sessions", json={"trainee_id": trainee_id, "scenario_id": scenario_id, "start_node": "hall"})
    assert resp.status_code == 200
    session = resp.json()
    session_id = session["id"]
    assert session["initial_route"]["reachable"] is True
    assert session["initial_route"]["goal"] == "assembly"

    client.post(
        f"/api/sessions/{session_id}/movement",
        json={"samples": [{"t": 0.0, "node_id": "hall"}, {"t": 2.0, "node_id": "exit_main"}, {"t": 4.0, "node_id": "assembly"}]},
    )
    resp = client.post(f"/api/sessions/{session_id}/complete", json={"outcome": "evacuated"})
    assert resp.status_code == 200
    assert resp.json()["overall_score"] >= 0

    resp = client.delete(f"/api/buildings/{building_id}")
    assert resp.status_code == 204
    resp = client.get(f"/api/buildings/{building_id}")
    assert resp.status_code == 404


def test_default_building_cannot_be_deleted(client):
    resp = client.delete("/api/buildings/default")
    assert resp.status_code == 400


def test_unknown_building_scenario_creation_404s(client):
    resp = client.post(
        "/api/buildings/does-not-exist/scenarios",
        json={
            "name": "x",
            "fire_sources": [{"node_id": "a"}],
            "npc_spawn_node": "a",
        },
    )
    assert resp.status_code == 404
