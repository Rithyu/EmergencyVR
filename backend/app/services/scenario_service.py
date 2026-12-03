from __future__ import annotations

from app.core.scenario import ScenarioConfig, get_scenario, list_scenarios
from app.schemas.schemas import ScenarioOut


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
    )


def list_scenario_out() -> list[ScenarioOut]:
    return [to_scenario_out(s) for s in list_scenarios()]


def get_scenario_out(scenario_id: str) -> ScenarioOut:
    return to_scenario_out(get_scenario(scenario_id))
