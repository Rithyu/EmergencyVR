def test_list_scenarios_returns_six(client):
    resp = client.get("/api/scenarios")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 6


def test_get_single_scenario(client):
    resp = client.get("/api/scenarios/basic_evacuation")
    assert resp.status_code == 200
    assert resp.json()["id"] == "basic_evacuation"


def test_get_scenario_full_includes_fire_sources(client):
    resp = client.get("/api/scenarios/multi_fire/full")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["fire_sources"]) == 2
    assert data["fire_sources"][0]["node_id"] == "lab_g"


def test_unknown_scenario_404(client):
    resp = client.get("/api/scenarios/not_real")
    assert resp.status_code == 404


def test_health(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}
