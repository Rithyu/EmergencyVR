from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class ScenarioOut(BaseModel):
    id: str
    name: str
    description: str
    difficulty: str
    guided: bool
    objectives: list[str]
    estimated_minutes: int
    requires_equipment_interaction: bool
    npc_count: int
    fire_source_count: int
    building_id: str = "default"


class FireSourceOut(BaseModel):
    node_id: str
    intensity: float
    growth_rate: float
    fuel: float
    influence_radius: float


class ScheduledEventOut(BaseModel):
    time_s: float
    kind: str
    params: dict[str, Any]


class ScenarioFullOut(ScenarioOut):
    seed: int
    npc_spawn_node: str
    smoke_generation_rate: float
    fire_sources: list[FireSourceOut]
    scheduled_events: list[ScheduledEventOut]


class TraineeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class TraineeOut(BaseModel):
    id: int
    name: str


class SessionCreate(BaseModel):
    trainee_id: int
    scenario_id: str
    start_node: str = "classroom_g1"


class SessionOut(BaseModel):
    id: int
    scenario_id: str
    seed: int
    guided: bool
    start_node: str
    outcome: str
    initial_route: "RouteOut"


class RouteOut(BaseModel):
    reachable: bool
    path: list[str]
    goal: str | None
    total_distance: float
    hazard_exposure: float
    reason: str | None


class EventIn(BaseModel):
    client_event_id: str
    timestamp_s: float
    kind: str
    payload: dict[str, Any] = Field(default_factory=dict)


class EventBatchIn(BaseModel):
    events: list[EventIn]


class EventBatchOut(BaseModel):
    accepted: int
    duplicates: int


class MovementSampleIn(BaseModel):
    t: float
    node_id: str


class MovementBatchIn(BaseModel):
    samples: list[MovementSampleIn]


class SessionCompleteIn(BaseModel):
    outcome: Literal["evacuated", "failed", "incomplete"]


class CategoryOut(BaseModel):
    score: float
    weight: float
    detail: str


class AssessmentOut(BaseModel):
    session_id: int
    overall_score: float
    categories: dict[str, CategoryOut]
    recommendations: list[str]
    recommended_path: list[str]


class TrainingHistoryItem(BaseModel):
    session_id: int
    scenario_id: str
    started_at: str
    outcome: str
    overall_score: float | None


class AdaptiveDecisionOut(BaseModel):
    level: str
    fire_source_count: int
    smoke_rate_multiplier: float
    npc_count: int
    blocked_exit_count: int
    explanation: str
    inputs_considered: dict[str, Any]


class BenchmarkSummaryOut(BaseModel):
    id: int
    created_at: str
    summary: dict[str, Any]
    row_count: int


class BenchmarkDetailOut(BenchmarkSummaryOut):
    rows: list[dict[str, Any]]


class PreferencesOut(BaseModel):
    graphics_quality: str
    audio_volume: float
    mouse_sensitivity: float
    guidance_enabled: bool
    vr_comfort_mode: bool
    accessibility: dict[str, Any]


class PreferencesIn(BaseModel):
    graphics_quality: Literal["low", "medium", "high"] | None = None
    audio_volume: float | None = None
    mouse_sensitivity: float | None = None
    guidance_enabled: bool | None = None
    vr_comfort_mode: bool | None = None
    accessibility: dict[str, Any] | None = None


class ReplayOut(BaseModel):
    session_id: int
    movement: list[MovementSampleIn]
    events: list[EventIn]
    hazard_timeline: list[dict[str, Any]]
    recommended_path: list[str]


class BuildingCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=500)
    graph: dict[str, Any]


class RoomSummaryOut(BaseModel):
    id: str
    name: str
    floor: int
    flammable: str


class BuildingSummaryOut(BaseModel):
    id: str
    name: str
    description: str
    is_builtin: bool
    room_count: int
    floor_count: int
    created_at: str


class BuildingDetailOut(BuildingSummaryOut):
    graph: dict[str, Any]
    rooms: list[RoomSummaryOut]


class BuildingValidateIn(BaseModel):
    graph: dict[str, Any]


class BuildingValidateOut(BaseModel):
    valid: bool
    errors: list[str]
    room_count: int
    floor_count: int
    exit_count: int
    assembly_count: int


class FireSourceIn(BaseModel):
    node_id: str
    intensity: float = 0.15
    growth_rate: float = 0.06
    fuel: float = 0.6
    influence_radius: float = 14.0


class CustomScenarioCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=500)
    difficulty: Literal["beginner", "intermediate", "advanced"] = "intermediate"
    guided: bool = True
    objectives: list[str] = Field(default_factory=list)
    estimated_minutes: int = 5
    fire_sources: list[FireSourceIn] = Field(min_length=1)
    npc_count: int = 0
    npc_spawn_node: str
    smoke_generation_rate: float = 0.3
    requires_equipment_interaction: bool = False
