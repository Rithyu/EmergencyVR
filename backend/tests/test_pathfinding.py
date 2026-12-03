from app.core.graph import load_building_graph
from app.core.pathfinding import find_route


def test_baseline_shortest_path_reaches_assembly():
    graph = load_building_graph()
    result = find_route(graph, "classroom_g1", ["assembly"], hazard_aware=False)
    assert result.reachable
    assert result.path[0] == "classroom_g1"
    assert result.path[-1] == "assembly"


def test_hazard_aware_avoids_high_fire_risk_node():
    graph = load_building_graph()
    fire_risk = {"corridor_g_3": 0.9}
    result = find_route(graph, "classroom_g1", ["assembly"], fire_risk=fire_risk, hazard_aware=True)
    assert result.reachable
    assert "corridor_g_3" not in result.path


def test_blocked_edge_forces_alternative_route():
    graph = load_building_graph()
    baseline = find_route(graph, "reception", ["assembly"], hazard_aware=False)
    assert baseline.path == ["reception", "exit_a", "assembly"]
    rerouted = find_route(graph, "reception", ["assembly"], blocked_edges={"e12"}, hazard_aware=False)
    assert rerouted.reachable
    assert "exit_a" not in rerouted.path
    assert rerouted.path[-2] == "exit_b"


def test_no_safe_route_when_all_exits_blocked():
    graph = load_building_graph()
    result = find_route(graph, "reception", ["assembly"], blocked_edges={"e12", "e13"}, hazard_aware=False)
    assert result.reachable is False
    assert result.reason is not None


def test_hazard_aware_prefers_safer_over_shorter_route():
    graph = load_building_graph()
    # The shortest route from reception is reception -> exit_a -> assembly. Making
    # exit_a unsafe must force a longer detour through the corridor to exit_b.
    fire_risk = {"exit_a": 0.95}
    baseline = find_route(graph, "reception", ["assembly"], hazard_aware=False)
    hazard_aware = find_route(graph, "reception", ["assembly"], fire_risk=fire_risk, hazard_aware=True)
    assert baseline.path == ["reception", "exit_a", "assembly"]
    assert hazard_aware.reachable
    assert "exit_a" not in hazard_aware.path
    assert hazard_aware.goal == "assembly"
    assert hazard_aware.total_distance > baseline.total_distance


def test_unreachable_start_node_reports_unsafe():
    graph = load_building_graph()
    result = find_route(graph, "lab_g", ["assembly"], fire_risk={"lab_g": 0.95}, hazard_aware=True)
    assert result.reachable is False
