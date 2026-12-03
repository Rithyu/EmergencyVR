def _create_trainee(client, name="Test Trainee"):
    resp = client.post("/api/trainees", json={"name": name})
    assert resp.status_code == 200
    return resp.json()["id"]


def test_full_session_lifecycle(client):
    trainee_id = _create_trainee(client)

    resp = client.post(
        "/api/sessions", json={"trainee_id": trainee_id, "scenario_id": "basic_evacuation", "start_node": "classroom_g1"}
    )
    assert resp.status_code == 200
    session = resp.json()
    session_id = session["id"]
    assert session["initial_route"]["reachable"] is True

    events = {
        "events": [
            {"client_event_id": "ev1", "timestamp_s": 5.0, "kind": "alarm_activated", "payload": {}},
            {"client_event_id": "ev2", "timestamp_s": 20.0, "kind": "assembly_reached", "payload": {}},
        ]
    }
    resp = client.post(f"/api/sessions/{session_id}/events", json=events)
    assert resp.status_code == 200
    assert resp.json()["accepted"] == 2

    movement = {
        "samples": [
            {"t": 0.0, "node_id": "classroom_g1"},
            {"t": 7.0, "node_id": "corridor_g_2"},
            {"t": 12.0, "node_id": "corridor_g_1"},
            {"t": 15.0, "node_id": "reception"},
            {"t": 18.0, "node_id": "exit_a"},
            {"t": 20.0, "node_id": "assembly"},
        ]
    }
    resp = client.post(f"/api/sessions/{session_id}/movement", json=movement)
    assert resp.status_code == 200
    assert resp.json()["accepted"] == 6

    resp = client.post(f"/api/sessions/{session_id}/complete", json={"outcome": "evacuated"})
    assert resp.status_code == 200
    assessment = resp.json()
    assert assessment["overall_score"] > 0
    assert "route_selection" in assessment["categories"]

    resp = client.get(f"/api/sessions/{session_id}/assessment")
    assert resp.status_code == 200
    assert resp.json()["overall_score"] == assessment["overall_score"]

    resp = client.get(f"/api/trainees/{trainee_id}/history")
    assert resp.status_code == 200
    history = resp.json()
    assert len(history) == 1
    assert history[0]["overall_score"] == assessment["overall_score"]


def test_duplicate_events_are_rejected(client):
    trainee_id = _create_trainee(client)
    resp = client.post(
        "/api/sessions", json={"trainee_id": trainee_id, "scenario_id": "basic_evacuation", "start_node": "classroom_g1"}
    )
    session_id = resp.json()["id"]

    events = {"events": [{"client_event_id": "dup1", "timestamp_s": 1.0, "kind": "alarm_activated", "payload": {}}]}
    resp1 = client.post(f"/api/sessions/{session_id}/events", json=events)
    resp2 = client.post(f"/api/sessions/{session_id}/events", json=events)
    assert resp1.json()["accepted"] == 1
    assert resp2.json()["accepted"] == 0
    assert resp2.json()["duplicates"] == 1


def test_replay_endpoint_returns_hazard_timeline(client):
    trainee_id = _create_trainee(client)
    resp = client.post(
        "/api/sessions", json={"trainee_id": trainee_id, "scenario_id": "basic_evacuation", "start_node": "classroom_g1"}
    )
    session_id = resp.json()["id"]
    client.post(f"/api/sessions/{session_id}/movement", json={"samples": [{"t": 0.0, "node_id": "classroom_g1"}]})

    resp = client.get(f"/api/sessions/{session_id}/replay")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["hazard_timeline"]) > 0


def test_adaptive_difficulty_endpoint_defaults_to_intermediate(client):
    trainee_id = _create_trainee(client)
    resp = client.get(f"/api/trainees/{trainee_id}/adaptive/adaptive_challenge")
    assert resp.status_code == 200
    assert resp.json()["level"] == "intermediate"


def test_preferences_roundtrip(client):
    trainee_id = _create_trainee(client)
    resp = client.get(f"/api/trainees/{trainee_id}/preferences")
    assert resp.status_code == 200
    assert resp.json()["graphics_quality"] == "medium"

    resp = client.put(f"/api/trainees/{trainee_id}/preferences", json={"graphics_quality": "high", "audio_volume": 0.5})
    assert resp.status_code == 200
    assert resp.json()["graphics_quality"] == "high"
    assert resp.json()["audio_volume"] == 0.5
