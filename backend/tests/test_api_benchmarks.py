def test_latest_benchmark_404_when_none_run(client):
    resp = client.get("/api/benchmarks/latest")
    assert resp.status_code == 404


def test_run_benchmark_and_fetch_latest(client):
    resp = client.post("/api/benchmarks/run")
    assert resp.status_code == 200
    data = resp.json()
    assert data["row_count"] > 0
    assert "avg_baseline_exec_ms" in data["summary"]

    resp = client.get("/api/benchmarks/latest")
    assert resp.status_code == 200
    assert resp.json()["id"] == data["id"]

    resp = client.get("/api/benchmarks/summary")
    assert resp.status_code == 200
    assert resp.json()["row_count"] == data["row_count"]
