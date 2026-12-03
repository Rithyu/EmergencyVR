from app.core.assessment import derive_metrics, score_session
from app.core.graph import load_building_graph
from app.core.scenario import get_scenario


def _events(*rows):
    return [{"timestamp_s": t, "kind": k, "payload": p} for t, k, p in rows]


def test_derive_metrics_reaction_and_evacuation_time():
    graph = load_building_graph()
    scenario = get_scenario("basic_evacuation")
    events = _events(
        (0.0, "session_start", {}),
        (0.0, "node_entered", {"node_id": "classroom_g1"}),
        (10.0, "alarm_activated", {}),
        (15.0, "node_entered", {"node_id": "corridor_g_2"}),
        (30.0, "node_entered", {"node_id": "assembly"}),
        (30.0, "assembly_reached", {}),
        (30.0, "session_end", {"outcome": "evacuated"}),
    )
    metrics = derive_metrics(events, graph, scenario)
    assert metrics.reaction_time_s == 10.0
    assert metrics.evacuation_time_s == 30.0
    assert metrics.actual_path == ["classroom_g1", "corridor_g_2", "assembly"]
    assert metrics.outcome == "evacuated"


def test_derive_metrics_counts_unsafe_exposure():
    graph = load_building_graph()
    scenario = get_scenario("basic_evacuation")
    events = _events(
        (0.0, "session_start", {}),
        (1.0, "hazard_exposure_tick", {"node_id": "lab_g", "fire_risk": 0.9, "smoke_risk": 0.1}),
        (2.0, "hazard_exposure_tick", {"node_id": "lab_g", "fire_risk": 0.9, "smoke_risk": 0.1}),
    )
    metrics = derive_metrics(events, graph, scenario)
    assert metrics.unsafe_route_attempts == 2
    assert metrics.hazard_exposure > 1.9


def test_score_session_perfect_run_scores_high():
    graph = load_building_graph()
    scenario = get_scenario("basic_evacuation")
    events = _events(
        (0.0, "session_start", {}),
        (0.0, "node_entered", {"node_id": "classroom_g1"}),
        (5.0, "alarm_activated", {}),
        (6.0, "node_entered", {"node_id": "corridor_g_2"}),
        (7.0, "node_entered", {"node_id": "corridor_g_1"}),
        (8.0, "node_entered", {"node_id": "reception"}),
        (9.0, "node_entered", {"node_id": "exit_a"}),
        (12.0, "node_entered", {"node_id": "assembly"}),
        (12.0, "assembly_reached", {}),
        (12.0, "session_end", {"outcome": "evacuated"}),
    )
    metrics = derive_metrics(events, graph, scenario)
    recommended = ["classroom_g1", "corridor_g_2", "corridor_g_1", "reception", "exit_a", "assembly"]
    optimal_distance = sum(
        graph.distance(recommended[i], recommended[i + 1]) for i in range(len(recommended) - 1)
    )
    result = score_session(metrics, scenario, recommended, optimal_distance)
    assert result.overall_score > 80


def test_score_session_never_evacuated_scores_zero_efficiency():
    graph = load_building_graph()
    scenario = get_scenario("basic_evacuation")
    events = _events((0.0, "session_start", {}))
    metrics = derive_metrics(events, graph, scenario)
    result = score_session(metrics, scenario, ["classroom_g1", "assembly"], 20.0)
    assert result.categories["evacuation_efficiency"].score == 0.0
    assert result.categories["reaction_alarm"].score == 0.0


def test_dangerous_extinguisher_use_penalized():
    graph = load_building_graph()
    scenario = get_scenario("basic_evacuation")
    events = _events(
        (0.0, "session_start", {}),
        (5.0, "alarm_activated", {}),
        (6.0, "extinguisher_used", {"node_id": "lab_g", "fire_intensity": 0.9}),
    )
    metrics = derive_metrics(events, graph, scenario)
    assert metrics.dangerous_extinguish_attempts == 1
    result = score_session(metrics, scenario, [], 10.0)
    assert result.categories["equipment_interaction"].score < 100
