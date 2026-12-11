"""The six training scenarios. Each has a fixed, documented configuration and a
seeded, reproducible schedule of environmental events (e.g. an exit becoming
blocked at t=20s) so the same scenario+seed always produces the same hazard
timeline, which the benchmark suite and jury demos rely on."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Literal

Difficulty = Literal["beginner", "intermediate", "advanced", "adaptive"]


@dataclass
class FireSourceSpec:
    node_id: str
    intensity: float = 0.15
    growth_rate: float = 0.08
    fuel: float = 0.6
    influence_radius: float = 14.0


@dataclass
class ScheduledEvent:
    time_s: float
    kind: Literal["block_edge", "unblock_edge", "trigger_alarm"]
    params: dict[str, Any] = field(default_factory=dict)


@dataclass
class ScenarioConfig:
    id: str
    name: str
    description: str
    difficulty: Difficulty
    guided: bool
    objectives: list[str]
    estimated_minutes: int
    fire_sources: list[FireSourceSpec]
    npc_count: int
    npc_spawn_node: str
    smoke_generation_rate: float
    scheduled_events: list[ScheduledEvent]
    requires_equipment_interaction: bool
    seed: int
    building_id: str = "default"


SCENARIOS: dict[str, ScenarioConfig] = {
    "basic_evacuation": ScenarioConfig(
        id="basic_evacuation",
        name="Basic Evacuation",
        description="A single contained fire breaks out in the Computer Laboratory. "
        "Exits are clear. Practice calm, direct evacuation with route guidance enabled.",
        difficulty="beginner",
        guided=True,
        objectives=["Activate the nearest fire alarm", "Evacuate to the Assembly Point"],
        estimated_minutes=4,
        fire_sources=[FireSourceSpec(node_id="lab_g", intensity=0.15, growth_rate=0.05, fuel=0.5)],
        npc_count=0,
        npc_spawn_node="classroom_g1",
        smoke_generation_rate=0.25,
        scheduled_events=[],
        requires_equipment_interaction=True,
        seed=1,
    ),
    "electrical_fire": ScenarioConfig(
        id="electrical_fire",
        name="Electrical Fire",
        description="An electrical fault ignites the Server Room. High fuel and fast growth "
        "mean this scenario rewards early alarm activation and discourages firefighting attempts.",
        difficulty="beginner",
        guided=True,
        objectives=["Activate the fire alarm within 20 seconds", "Evacuate without approaching the fire"],
        estimated_minutes=4,
        fire_sources=[FireSourceSpec(node_id="electrical_g", intensity=0.2, growth_rate=0.1, fuel=0.9)],
        npc_count=2,
        npc_spawn_node="classroom_g3",
        smoke_generation_rate=0.3,
        scheduled_events=[],
        requires_equipment_interaction=True,
        seed=2,
    ),
    "blocked_exit": ScenarioConfig(
        id="blocked_exit",
        name="Blocked Emergency Exit",
        description="The main entrance becomes inaccessible partway through evacuation, forcing "
        "a dynamic route recalculation toward the side emergency exit.",
        difficulty="intermediate",
        guided=True,
        objectives=["Reach an assembly point after the main exit is blocked"],
        estimated_minutes=5,
        fire_sources=[FireSourceSpec(node_id="classroom_g1", intensity=0.15, growth_rate=0.06, fuel=0.5)],
        npc_count=3,
        npc_spawn_node="classroom_g2",
        smoke_generation_rate=0.3,
        scheduled_events=[ScheduledEvent(time_s=20.0, kind="block_edge", params={"edge_id": "e12"})],
        requires_equipment_interaction=False,
        seed=3,
    ),
    "smoke_corridor": ScenarioConfig(
        id="smoke_corridor",
        name="Smoke-Filled Corridor",
        description="A slow-burning fire fills the ground-floor corridor with thickening smoke, "
        "progressively reducing visibility and forcing hazard-aware detours.",
        difficulty="intermediate",
        guided=True,
        objectives=["Evacuate while visibility drops below 40%"],
        estimated_minutes=5,
        fire_sources=[FireSourceSpec(node_id="classroom_g3", intensity=0.2, growth_rate=0.04, fuel=0.7, influence_radius=18.0)],
        npc_count=2,
        npc_spawn_node="classroom_g2",
        smoke_generation_rate=0.55,
        scheduled_events=[],
        requires_equipment_interaction=False,
        seed=4,
    ),
    "multi_fire": ScenarioConfig(
        id="multi_fire",
        name="Multiple Fire Sources",
        description="Simultaneous fires break out on both floors, changing the hazard distribution "
        "continuously and requiring repeated route recalculation.",
        difficulty="advanced",
        guided=False,
        objectives=["Evacuate both floors' simulated occupants", "Reach the Assembly Point"],
        estimated_minutes=6,
        fire_sources=[
            FireSourceSpec(node_id="lab_g", intensity=0.2, growth_rate=0.07, fuel=0.8),
            FireSourceSpec(node_id="staff_room", intensity=0.15, growth_rate=0.06, fuel=0.6),
        ],
        npc_count=5,
        npc_spawn_node="classroom_f2",
        smoke_generation_rate=0.4,
        scheduled_events=[ScheduledEvent(time_s=35.0, kind="block_edge", params={"edge_id": "e8"})],
        requires_equipment_interaction=False,
        seed=5,
    ),
    "adaptive_challenge": ScenarioConfig(
        id="adaptive_challenge",
        name="Adaptive Emergency Challenge",
        description="Parameters (fire count, smoke rate, blocked exits, occupant density) are "
        "selected automatically from your previous training performance. No route guidance.",
        difficulty="adaptive",
        guided=False,
        objectives=["Evacuate under conditions calibrated to your prior performance"],
        estimated_minutes=6,
        fire_sources=[FireSourceSpec(node_id="electrical_g", intensity=0.2, growth_rate=0.08, fuel=0.8)],
        npc_count=3,
        npc_spawn_node="classroom_g1",
        smoke_generation_rate=0.35,
        scheduled_events=[],
        requires_equipment_interaction=True,
        seed=6,
    ),
}


def get_scenario(scenario_id: str) -> ScenarioConfig:
    if scenario_id not in SCENARIOS:
        raise KeyError(f"Unknown scenario: {scenario_id}")
    return SCENARIOS[scenario_id]


def list_scenarios() -> list[ScenarioConfig]:
    return list(SCENARIOS.values())
