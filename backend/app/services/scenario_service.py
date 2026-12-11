from __future__ import annotations

from sqlalchemy.orm import Session

from app.core.scenario import FireSourceSpec, ScenarioConfig, ScheduledEvent, get_scenario, list_scenarios
from app.schemas.schemas import FireSourceOut, ScenarioFullOut, ScenarioOut, ScheduledEventOut


def to_scenario_out(scenario: ScenarioConfig) -> ScenarioOut:
    return ScenarioOut(
        id=scenario.id,
        name=scenario.name,
        description=scenario.description,
        difficulty=scenario.difficulty,
        guided=scenario.guided,
        objectives=scenario.objectives,
        estimated_minutes=scenario.estimated_minutes,
        requires_equipment_interaction=scenario.requires_equipment_interaction,
        npc_count=scenario.npc_count,
        fire_source_count=len(scenario.fire_sources),
        building_id=scenario.building_id,
    )


def list_scenario_out() -> list[ScenarioOut]:
    return [to_scenario_out(s) for s in list_scenarios()]


def to_scenario_full_out(scenario: ScenarioConfig) -> ScenarioFullOut:
    base = to_scenario_out(scenario)
    return ScenarioFullOut(
        **base.model_dump(),
        seed=scenario.seed,
        npc_spawn_node=scenario.npc_spawn_node,
        smoke_generation_rate=scenario.smoke_generation_rate,
        fire_sources=[
            FireSourceOut(
                node_id=f.node_id, intensity=f.intensity, growth_rate=f.growth_rate,
                fuel=f.fuel, influence_radius=f.influence_radius,
            )
            for f in scenario.fire_sources
        ],
        scheduled_events=[
            ScheduledEventOut(time_s=e.time_s, kind=e.kind, params=e.params) for e in scenario.scheduled_events
        ],
    )


def custom_scenario_to_config(row) -> ScenarioConfig:
    return ScenarioConfig(
        id=row.id,
        name=row.name,
        description=row.description,
        difficulty=row.difficulty,
        guided=row.guided,
        objectives=row.objectives,
        estimated_minutes=row.estimated_minutes,
        fire_sources=[FireSourceSpec(**fs) for fs in row.fire_sources],
        npc_count=row.npc_count,
        npc_spawn_node=row.npc_spawn_node,
        smoke_generation_rate=row.smoke_generation_rate,
        scheduled_events=[ScheduledEvent(**e) for e in row.scheduled_events],
        requires_equipment_interaction=row.requires_equipment_interaction,
        seed=row.seed,
        building_id=row.building_id,
    )


def resolve_scenario(db: Session, scenario_id: str) -> ScenarioConfig:
    """Looks up a scenario by id, trying the built-in catalog first and
    falling back to a user-created custom scenario persisted in the DB."""
    try:
        return get_scenario(scenario_id)
    except KeyError:
        pass

    from app.services.building_service import get_custom_scenario

    row = get_custom_scenario(db, scenario_id)
    if row is None:
        raise KeyError(f"Unknown scenario: {scenario_id}")
    return custom_scenario_to_config(row)
