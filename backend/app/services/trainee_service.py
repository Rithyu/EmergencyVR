from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.models import AssessmentResult, TraineeProfile, TrainingSession, UserPreference


def create_trainee(db: Session, name: str) -> TraineeProfile:
    trainee = TraineeProfile(name=name)
    db.add(trainee)
    db.commit()
    db.refresh(trainee)
    return trainee


def get_trainee(db: Session, trainee_id: int) -> TraineeProfile | None:
    return db.get(TraineeProfile, trainee_id)


def list_trainees(db: Session) -> list[TraineeProfile]:
    return list(db.scalars(select(TraineeProfile)).all())


def get_or_create_preferences(db: Session, trainee_id: int) -> UserPreference:
    pref = db.scalar(select(UserPreference).where(UserPreference.trainee_id == trainee_id))
    if pref is None:
        pref = UserPreference(trainee_id=trainee_id)
        db.add(pref)
        db.commit()
        db.refresh(pref)
    return pref


def update_preferences(db: Session, trainee_id: int, data: dict) -> UserPreference:
    pref = get_or_create_preferences(db, trainee_id)
    for key, value in data.items():
        if value is not None:
            setattr(pref, key, value)
    db.commit()
    db.refresh(pref)
    return pref


def get_history(db: Session, trainee_id: int) -> list[tuple[TrainingSession, AssessmentResult | None]]:
    sessions = list(
        db.scalars(
            select(TrainingSession)
            .where(TrainingSession.trainee_id == trainee_id)
            .order_by(TrainingSession.started_at.desc())
        ).all()
    )
    return [(s, s.assessment) for s in sessions]
