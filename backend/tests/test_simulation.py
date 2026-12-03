from app.core.scenario import get_scenario
from app.core.simulation import ScenarioRun, run_timeline, verify_session


def test_scenario_run_steps_without_error():
    scenario = get_scenario("blocked_exit")
    run = ScenarioRun.start(scenario)
    for _ in range(40):
        run.step(scenario)
    assert run.t > 0


def test_blocked_exit_scenario_blocks_edge_after_scheduled_time():
    scenario = get_scenario("blocked_exit")
    run = ScenarioRun.start(scenario)
    for _ in range(60):
        run.step(scenario)
    assert "e12" in run.blocked_edges


def test_route_recalculates_after_block():
    scenario = get_scenario("blocked_exit")
    run = ScenarioRun.start(scenario)
    early_route = run.route_from("classroom_g2")
    for _ in range(60):
        run.step(scenario)
    late_route = run.route_from("classroom_g2")
    assert early_route.reachable
    assert late_route.reachable
    assert "exit_a" not in late_route.path


def test_run_timeline_produces_snapshots():
    scenario = get_scenario("basic_evacuation")
    snapshots = run_timeline(scenario, duration_s=10.0, start_node="classroom_g1")
    assert len(snapshots) == 20
    assert snapshots[-1].t > snapshots[0].t


def test_verify_session_derives_hazard_exposure_server_side():
    scenario = get_scenario("basic_evacuation")
    movement_log = [
        {"t": 0.0, "node_id": "classroom_g1"},
        {"t": 10.0, "node_id": "corridor_g_2"},
        {"t": 20.0, "node_id": "assembly"},
    ]
    interaction_log = [
        {"t": 5.0, "kind": "alarm_activated", "payload": {}},
        {"t": 20.0, "kind": "assembly_reached", "payload": {}},
        {"t": 20.0, "kind": "session_end", "payload": {"outcome": "evacuated"}},
    ]
    events, recommended_path, optimal_distance = verify_session(
        scenario, movement_log, interaction_log, start_node="classroom_g1"
    )
    kinds = {e["kind"] for e in events}
    assert "hazard_exposure_tick" in kinds
    assert "node_entered" in kinds
    assert optimal_distance > 0
