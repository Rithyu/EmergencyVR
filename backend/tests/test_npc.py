from app.core.graph import load_building_graph
from app.core.npc import NPCEngine


def test_npcs_spawn_and_move_toward_exit():
    graph = load_building_graph()
    engine = NPCEngine(graph=graph, exit_ids=["exit_a", "exit_b"])
    engine.spawn("classroom_g1", 3)
    assert len(engine.npcs) == 3
    for npc in engine.npcs.values():
        assert npc.path


def test_npcs_eventually_evacuate():
    graph = load_building_graph()
    engine = NPCEngine(graph=graph, exit_ids=["exit_a", "exit_b"])
    engine.spawn("classroom_g1", 2)
    for _ in range(200):
        engine.step(1.0, blocked_edges=set())
    assert engine.evacuated_count() == 2


def test_npcs_contribute_congestion():
    graph = load_building_graph()
    engine = NPCEngine(graph=graph, exit_ids=["exit_a", "exit_b"])
    engine.spawn("classroom_g1", 5)
    engine.step(0.1, blocked_edges=set())
    assert sum(engine.congestion.values()) > 0


def test_npcs_reroute_when_blocked():
    graph = load_building_graph()
    engine = NPCEngine(graph=graph, exit_ids=["exit_a", "exit_b"])
    engine.spawn("reception", 1)
    npc = next(iter(engine.npcs.values()))
    assert npc.path == ["reception", "exit_a"]
    engine.step(0.1, blocked_edges={"e12"})
    assert npc.path[:2] != ["reception", "exit_a"]
    assert npc.path[-1] == "exit_b"
