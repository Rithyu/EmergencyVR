from app.core.benchmark import benchmark_scenario, rows_to_dicts, summarize
from app.core.scenario import get_scenario


def test_benchmark_scenario_produces_rows():
    scenario = get_scenario("blocked_exit")
    rows = benchmark_scenario(scenario, "reception", [5.0, 25.0])
    assert len(rows) == 2
    assert rows[0].scenario_id == "blocked_exit"


def test_benchmark_reflects_blocked_exit_after_schedule():
    scenario = get_scenario("blocked_exit")
    rows = benchmark_scenario(scenario, "reception", [5.0, 25.0])
    before, after = rows
    assert before.baseline_reachable
    assert after.baseline_reachable
    # after the scheduled block at t=20s the main exit route is gone, so the
    # baseline distance to assembly from reception should increase.
    assert after.baseline_distance > before.baseline_distance


def test_benchmark_is_reproducible_for_same_seed():
    scenario = get_scenario("basic_evacuation")
    rows_a = benchmark_scenario(scenario, "classroom_g1", [5.0, 10.0])
    rows_b = benchmark_scenario(scenario, "classroom_g1", [5.0, 10.0])
    assert [r.baseline_distance for r in rows_a] == [r.baseline_distance for r in rows_b]
    assert [r.hazard_hazard_exposure for r in rows_a] == [r.hazard_hazard_exposure for r in rows_b]


def test_summarize_handles_empty():
    assert summarize([]) == {}


def test_rows_to_dicts_is_json_serializable():
    import json

    scenario = get_scenario("basic_evacuation")
    rows = benchmark_scenario(scenario, "classroom_g1", [5.0])
    json.dumps(rows_to_dicts(rows))
