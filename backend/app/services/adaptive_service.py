from __future__ import annotations

from dataclasses import asdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.adaptive_difficulty import AdaptiveDecision, SessionSummary, compute_adaptive_overrides
from app.models.models import AssessmentResult, DifficultyHistory, TrainingSession


def compute_for_trainee(db: Session, trainee_id: int, scenario_id: str) -> AdaptiveDecision:
    rows = list(
        db.scalars(
            select(TrainingSession)
            .where(TrainingSession.trainee_id == trainee_id, TrainingSession.scenario_id == scenario_id)
            .order_by(TrainingSession.started_at.asc())
        ).all()
    )
    history: list[SessionSummary] = []
    for session in rows:
        assessment = db.scalar(select(AssessmentResult).where(AssessmentResult.session_id == session.id))
        if assessment is not None:
            history.append(SessionSummary(overall_score=assessment.overall_score, completed=session.outcome == "evacuated"))

    decision = compute_adaptive_overrides(history)
    db.add(DifficultyHistory(trainee_id=trainee_id, level=decision.level, decision=asdict(decision)))
    db.commit()
    return decision
