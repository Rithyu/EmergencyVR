from app.core.fire import FireEngine
from app.core.graph import load_building_graph
from app.core.smoke import SmokeEngine


def test_smoke_accumulates_near_fire():
    graph = load_building_graph()
    fire = FireEngine(graph=graph)
    fire.add_source("lab_g", intensity=0.7, growth_rate=0.0, fuel=1.0)
    smoke = SmokeEngine(graph=graph)
    for _ in range(10):
        fire.step(1.0, allow_spread=False)
        smoke.step(1.0, fire)
    assert smoke.density["lab_g"] > 0.0


def test_smoke_reduces_visibility():
    graph = load_building_graph()
    fire = FireEngine(graph=graph)
    fire.add_source("lab_g", intensity=0.9, growth_rate=0.0, fuel=1.0)
    smoke = SmokeEngine(graph=graph, generation_rate=0.9)
    for _ in range(15):
        fire.step(1.0, allow_spread=False)
        smoke.step(1.0, fire)
    assert smoke.visibility_at("lab_g") < 1.0


def test_smoke_dissipates_once_fire_extinguished():
    graph = load_building_graph()
    fire = FireEngine(graph=graph)
    source = fire.add_source("lab_g", intensity=0.9, growth_rate=0.0, fuel=1.0)
    smoke = SmokeEngine(graph=graph, generation_rate=0.9)
    for _ in range(10):
        fire.step(1.0, allow_spread=False)
        smoke.step(1.0, fire)
    peak = smoke.density["lab_g"]
    source.active = False
    source.intensity = 0.0
    for _ in range(40):
        fire.step(1.0, allow_spread=False)
        smoke.step(1.0, fire)
    assert smoke.density["lab_g"] < peak


def test_outdoor_nodes_never_hold_smoke():
    graph = load_building_graph()
    fire = FireEngine(graph=graph)
    fire.add_source("reception", intensity=0.9, growth_rate=0.0, fuel=1.0)
    smoke = SmokeEngine(graph=graph, generation_rate=0.9)
    for _ in range(10):
        fire.step(1.0, allow_spread=False)
        smoke.step(1.0, fire)
    assert smoke.density["exit_a"] == 0.0
    assert smoke.density["assembly"] == 0.0
