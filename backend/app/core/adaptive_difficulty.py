"""Deterministic, rule-based adaptive difficulty for the 'Adaptive Emergency
Challenge' scenario. This is explicitly NOT machine learning: every decision
follows a fixed, documented rule and comes with a plain-English explanation of
why the difficulty moved, so the jury (and the trainee) can see the reasoning.
"""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class SessionSummary:
    overall_score: float
    completed: bool


@dataclass
class AdaptiveDecision:
    level: str
    fire_source_count: int
    smoke_rate_multiplier: float
    npc_count: int
    blocked_exit_count: int
    explanation: str
    inputs_considered: dict = field(default_factory=dict)


HIGH_SCORE_THRESHOLD = 85.0
LOW_SCORE_THRESHOLD = 50.0
HISTORY_WINDOW = 3


def compute_adaptive_overrides(history: list[SessionSummary]) -> AdaptiveDecision:
    recent = history[-HISTORY_WINDOW:]
    inputs = {
        "sessions_considered": len(recent),
        "scores": [round(s.overall_score, 1) for s in recent],
        "any_incomplete": any(not s.completed for s in recent),
    }

    if not recent:
        return AdaptiveDecision(
            level="intermediate",
            fire_source_count=1,
            smoke_rate_multiplier=1.0,
            npc_count=3,
            blocked_exit_count=0,
            explanation="No training history is available yet, so the adaptive challenge starts "
            "at the baseline intermediate configuration (1 fire source, standard smoke rate, 3 "
            "occupants, no pre-blocked exits).",
            inputs_considered=inputs,
        )

    avg_score = sum(s.overall_score for s in recent) / len(recent)
    inputs["average_score"] = round(avg_score, 1)

    if inputs["any_incomplete"] or avg_score < LOW_SCORE_THRESHOLD:
        return AdaptiveDecision(
            level="reduced",
            fire_source_count=1,
            smoke_rate_multiplier=0.7,
            npc_count=1,
            blocked_exit_count=0,
            explanation=(
                f"Average score over the last {len(recent)} session(s) was {avg_score:.1f} "
                f"(below the {LOW_SCORE_THRESHOLD:.0f} threshold) or an evacuation was left "
                "incomplete, so difficulty is reduced to rebuild fundamentals: 1 fire source, "
                "70% smoke generation rate, 1 occupant, no pre-blocked exits."
            ),
            inputs_considered=inputs,
        )

    if avg_score >= HIGH_SCORE_THRESHOLD:
        return AdaptiveDecision(
            level="increased",
            fire_source_count=3,
            smoke_rate_multiplier=1.3,
            npc_count=5,
            blocked_exit_count=1,
            explanation=(
                f"Average score over the last {len(recent)} session(s) was {avg_score:.1f} "
                f"(at or above the {HIGH_SCORE_THRESHOLD:.0f} threshold), so difficulty is "
                "increased: 3 fire sources, 130% smoke generation rate, 5 occupants, and one "
                "exit pre-blocked at session start."
            ),
            inputs_considered=inputs,
        )

    return AdaptiveDecision(
        level="baseline",
        fire_source_count=2,
        smoke_rate_multiplier=1.0,
        npc_count=3,
        blocked_exit_count=0,
        explanation=(
            f"Average score over the last {len(recent)} session(s) was {avg_score:.1f}, within "
            f"the target band ({LOW_SCORE_THRESHOLD:.0f}-{HIGH_SCORE_THRESHOLD:.0f}), so the "
            "baseline adaptive configuration is kept: 2 fire sources, standard smoke rate, 3 "
            "occupants, no pre-blocked exits."
        ),
        inputs_considered=inputs,
    )
