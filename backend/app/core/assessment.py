"""Transparent, event-driven performance assessment.

Every number here is derived from actual recorded SessionEvent rows - nothing
is fabricated or hardcoded per trainee. Formulas, thresholds and weights are
documented inline and in docs/ALGORITHMS.md; duplicate events are rejected at
ingestion time (see services/session_service.py), not here.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from app.core.graph import BuildingGraph
from app.core.pathfinding import UNSAFE_FIRE_RISK
from app.core.scenario import ScenarioConfig

CATEGORY_WEIGHTS = {
    "reaction_alarm": 20.0,
    "route_selection": 25.0,
    "hazard_avoidance": 25.0,
    "equipment_interaction": 10.0,
    "evacuation_efficiency": 20.0,
}

REACTION_EXPECTED_S = 25.0
DANGEROUS_EXTINGUISH_THRESHOLD = 0.5


def _clamp(value: float, lo: float = 0.0, hi: float = 100.0) -> float:
    return max(lo, min(hi, value))


@dataclass
class SessionMetrics:
    reaction_time_s: float | None
    evacuation_time_s: float | None
    actual_path: list[str]
    distance_traveled: float
    hazard_exposure: float
    unsafe_route_attempts: int
    alarm_activated: bool
    dangerous_extinguish_attempts: int
    outcome: str  # "evacuated" | "failed" | "incomplete"


@dataclass
class CategoryResult:
    score: float
    weight: float
    detail: str


@dataclass
class AssessmentResult:
    overall_score: float
    categories: dict[str, CategoryResult]
    recommendations: list[str]
    metrics: SessionMetrics


def derive_metrics(events: list[dict], graph: BuildingGraph, scenario: ScenarioConfig) -> SessionMetrics:
    events = sorted(events, key=lambda e: e["timestamp_s"])
    start_t = events[0]["timestamp_s"] if events else 0.0

    reaction_time_s: float | None = None
    evacuation_time_s: float | None = None
    alarm_activated = False
    unsafe_route_attempts = 0
    hazard_exposure = 0.0
    dangerous_extinguish_attempts = 0
    outcome = "incomplete"
    actual_path: list[str] = []

    for e in events:
        kind = e["kind"]
        payload = e.get("payload") or {}
        t = e["timestamp_s"]

        if kind == "alarm_activated" and not alarm_activated:
            alarm_activated = True
            reaction_time_s = t - start_t
        elif kind == "assembly_reached" and evacuation_time_s is None:
            evacuation_time_s = t - start_t
        elif kind == "node_entered":
            node_id = payload.get("node_id")
            if node_id and (not actual_path or actual_path[-1] != node_id):
                actual_path.append(node_id)
        elif kind == "hazard_exposure_tick":
            fire_risk = float(payload.get("fire_risk", 0.0))
            smoke_risk = float(payload.get("smoke_risk", 0.0))
            hazard_exposure += fire_risk + smoke_risk
            if fire_risk >= UNSAFE_FIRE_RISK:
                unsafe_route_attempts += 1
        elif kind == "extinguisher_used":
            if float(payload.get("fire_intensity", 0.0)) >= DANGEROUS_EXTINGUISH_THRESHOLD:
                dangerous_extinguish_attempts += 1
        elif kind == "session_end":
            outcome = payload.get("outcome", "incomplete")

    if outcome == "incomplete" and evacuation_time_s is not None:
        outcome = "evacuated"

    distance_traveled = sum(
        graph.distance(actual_path[i], actual_path[i + 1])
        for i in range(len(actual_path) - 1)
        if actual_path[i] in graph.nodes and actual_path[i + 1] in graph.nodes
    )

    return SessionMetrics(
        reaction_time_s=reaction_time_s,
        evacuation_time_s=evacuation_time_s,
        actual_path=actual_path,
        distance_traveled=distance_traveled,
        hazard_exposure=hazard_exposure,
        unsafe_route_attempts=unsafe_route_attempts,
        alarm_activated=alarm_activated,
        dangerous_extinguish_attempts=dangerous_extinguish_attempts,
        outcome=outcome,
    )


def score_session(
    metrics: SessionMetrics,
    scenario: ScenarioConfig,
    recommended_path: list[str],
    optimal_distance: float,
) -> AssessmentResult:
    categories: dict[str, CategoryResult] = {}

    if not scenario.requires_equipment_interaction:
        categories["reaction_alarm"] = CategoryResult(
            100.0, CATEGORY_WEIGHTS["reaction_alarm"], "Alarm activation is not required in this scenario."
        )
    elif metrics.reaction_time_s is None:
        categories["reaction_alarm"] = CategoryResult(
            0.0, CATEGORY_WEIGHTS["reaction_alarm"], "The fire alarm was never activated."
        )
    else:
        late = max(0.0, metrics.reaction_time_s - REACTION_EXPECTED_S)
        score = _clamp(100.0 - late * 4.0)
        categories["reaction_alarm"] = CategoryResult(
            score, CATEGORY_WEIGHTS["reaction_alarm"],
            f"Alarm activated at {metrics.reaction_time_s:.1f}s (expected within {REACTION_EXPECTED_S:.0f}s).",
        )

    rec_set, act_set = set(recommended_path), set(metrics.actual_path)
    overlap_ratio = (len(rec_set & act_set) / len(rec_set)) if rec_set else 1.0
    off_route = len(act_set - rec_set)
    deviation_penalty = min(40.0, off_route * 8.0)
    route_score = _clamp(overlap_ratio * 100.0 - deviation_penalty)
    categories["route_selection"] = CategoryResult(
        route_score, CATEGORY_WEIGHTS["route_selection"],
        f"{len(rec_set & act_set)}/{len(rec_set) or 1} recommended nodes visited; {off_route} off-route node(s).",
    )

    hazard_score = _clamp(100.0 - metrics.unsafe_route_attempts * 15.0 - min(40.0, metrics.hazard_exposure * 10.0))
    categories["hazard_avoidance"] = CategoryResult(
        hazard_score, CATEGORY_WEIGHTS["hazard_avoidance"],
        f"{metrics.unsafe_route_attempts} unsafe-node entries; cumulative hazard exposure {metrics.hazard_exposure:.2f}.",
    )

    if not scenario.requires_equipment_interaction:
        categories["equipment_interaction"] = CategoryResult(
            100.0, CATEGORY_WEIGHTS["equipment_interaction"], "No equipment interaction required this scenario."
        )
    else:
        equip_score = 100.0 if metrics.alarm_activated else 0.0
        equip_score -= metrics.dangerous_extinguish_attempts * 30.0
        equip_score = _clamp(equip_score)
        categories["equipment_interaction"] = CategoryResult(
            equip_score, CATEGORY_WEIGHTS["equipment_interaction"],
            f"Alarm activated: {metrics.alarm_activated}; risky extinguisher attempts: {metrics.dangerous_extinguish_attempts}.",
        )

    if metrics.outcome != "evacuated" or metrics.evacuation_time_s is None:
        categories["evacuation_efficiency"] = CategoryResult(
            0.0, CATEGORY_WEIGHTS["evacuation_efficiency"], f"Evacuation outcome: {metrics.outcome}."
        )
    else:
        expected_time_s = optimal_distance / 1.3 + 10.0
        time_ratio = min(1.0, expected_time_s / max(metrics.evacuation_time_s, expected_time_s))
        distance_ratio = min(1.0, optimal_distance / max(metrics.distance_traveled, optimal_distance, 0.01))
        eff_score = _clamp(100.0 * (0.5 * time_ratio + 0.5 * distance_ratio))
        categories["evacuation_efficiency"] = CategoryResult(
            eff_score, CATEGORY_WEIGHTS["evacuation_efficiency"],
            f"Evacuated in {metrics.evacuation_time_s:.1f}s over {metrics.distance_traveled:.1f}m "
            f"(optimal ~{expected_time_s:.1f}s over {optimal_distance:.1f}m).",
        )

    overall = sum(c.score / 100.0 * c.weight for c in categories.values())

    recommendations: list[str] = []
    if categories["reaction_alarm"].score < 70:
        recommendations.append("Activate the fire alarm sooner after noticing a hazard - every second of delay costs points.")
    if categories["route_selection"].score < 70:
        recommendations.append("Follow corridors away from fire/smoke indicators rather than the most familiar route.")
    if categories["hazard_avoidance"].score < 70:
        recommendations.append("Avoid moving through rooms with visible fire or heavy smoke; reroute earlier.")
    if categories["equipment_interaction"].score < 70:
        recommendations.append("Use the fire alarm, and do not attempt to fight fires beyond a small, contained flame.")
    if categories["evacuation_efficiency"].score < 70:
        recommendations.append("Move with more urgency and avoid backtracking to shorten evacuation time and distance.")
    if not recommendations:
        recommendations.append("Strong performance across all categories - maintain this response pattern.")

    return AssessmentResult(overall_score=round(overall, 1), categories=categories, recommendations=recommendations, metrics=metrics)
