from app.core.fire import FireEngine
from app.core.graph import load_building_graph


def test_fire_grows_while_fuel_remains():
    graph = load_building_graph()
    engine = FireEngine(graph=graph)
    source = engine.add_source("lab_g", intensity=0.1, growth_rate=0.1, fuel=0.9)
    engine.step(1.0, allow_spread=False)
    assert source.intensity > 0.1
    assert source.fuel < 0.9


def test_fire_burns_out_when_fuel_exhausted():
    graph = load_building_graph()
    engine = FireEngine(graph=graph)
    source = engine.add_source("lab_g", intensity=0.5, growth_rate=0.2, fuel=0.001, consumption_rate=1.0)
    for _ in range(20):
        engine.step(1.0, allow_spread=False)
    assert source.active is False
    assert source.intensity == 0.0


def test_fire_risk_decays_with_distance():
    graph = load_building_graph()
    engine = FireEngine(graph=graph)
    engine.add_source("lab_g", intensity=0.8, growth_rate=0.0, fuel=1.0, influence_radius=20.0)
    engine.step(1.0, allow_spread=False)
    assert engine.risk_at("lab_g") > engine.risk_at("corridor_g_3")
    assert engine.risk_at("corridor_g_3") > engine.risk_at("classroom_f1")


def test_fire_spreads_to_adjacent_flammable_room():
    graph = load_building_graph()
    engine = FireEngine(graph=graph)
    engine.add_source("electrical_g", intensity=1.0, growth_rate=0.0, fuel=1.0, influence_radius=20.0)
    for _ in range(5):
        engine.step(1.0, allow_spread=True)
    assert len(engine.active_sources()) > 1


def test_fire_does_not_exceed_max_intensity():
    graph = load_building_graph()
    engine = FireEngine(graph=graph)
    source = engine.add_source("lab_g", intensity=0.99, growth_rate=0.5, fuel=1.0)
    for _ in range(10):
        engine.step(1.0, allow_spread=False)
    assert source.intensity <= 1.0
