from app.core.graph import get_building_graph
from app.core.scenario import SCENARIOS, get_scenario, list_scenarios


def test_six_scenarios_registered():
    assert len(SCENARIOS) == 6


def test_every_scenario_fire_source_node_exists_in_graph():
    graph = get_building_graph()
    for scenario in list_scenarios():
        for spec in scenario.fire_sources:
            assert spec.node_id in graph.nodes


def test_every_scenario_npc_spawn_node_exists():
    graph = get_building_graph()
    for scenario in list_scenarios():
        assert scenario.npc_spawn_node in graph.nodes


def test_scheduled_event_edges_exist():
    graph = get_building_graph()
    edge_ids = {e.id for e in graph.edges}
    for scenario in list_scenarios():
        for ev in scenario.scheduled_events:
            if "edge_id" in ev.params:
                assert ev.params["edge_id"] in edge_ids


def test_get_unknown_scenario_raises():
    try:
        get_scenario("does_not_exist")
        assert False, "expected KeyError"
    except KeyError:
        pass


def test_scenarios_have_unique_seeds():
    seeds = [s.seed for s in list_scenarios()]
    assert len(seeds) == len(set(seeds))
