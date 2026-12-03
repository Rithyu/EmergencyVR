from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.schemas.schemas import (
    AdaptiveDecisionOut,
    PreferencesIn,
    PreferencesOut,
    TraineeCreate,
    TraineeOut,
    TrainingHistoryItem,
)
from app.services import adaptive_service, trainee_service

router = APIRouter(prefix="/trainees", tags=["trainees"])


@router.post("", response_model=TraineeOut)
def create_trainee(payload: TraineeCreate, db: Session = Depends(get_db)):
    trainee = trainee_service.create_trainee(db, payload.name)
    return TraineeOut(id=trainee.id, name=trainee.name)


@router.get("", response_model=list[TraineeOut])
def list_trainees(db: Session = Depends(get_db)):
    return [TraineeOut(id=t.id, name=t.name) for t in trainee_service.list_trainees(db)]


@router.get("/{trainee_id}/history", response_model=list[TrainingHistoryItem])
def get_history(trainee_id: int, db: Session = Depends(get_db)):
    if trainee_service.get_trainee(db, trainee_id) is None:
        raise HTTPException(status_code=404, detail="Trainee not found")
    rows = trainee_service.get_history(db, trainee_id)
    return [
        TrainingHistoryItem(
            session_id=s.id,
            scenario_id=s.scenario_id,
            started_at=s.started_at.isoformat(),
            outcome=s.outcome,
            overall_score=a.overall_score if a else None,
        )
        for s, a in rows
    ]


@router.get("/{trainee_id}/adaptive/{scenario_id}", response_model=AdaptiveDecisionOut)
def get_adaptive_decision(trainee_id: int, scenario_id: str, db: Session = Depends(get_db)):
    if trainee_service.get_trainee(db, trainee_id) is None:
        raise HTTPException(status_code=404, detail="Trainee not found")
    decision = adaptive_service.compute_for_trainee(db, trainee_id, scenario_id)
    return AdaptiveDecisionOut(**decision.__dict__)


@router.get("/{trainee_id}/preferences", response_model=PreferencesOut)
def get_preferences(trainee_id: int, db: Session = Depends(get_db)):
    if trainee_service.get_trainee(db, trainee_id) is None:
        raise HTTPException(status_code=404, detail="Trainee not found")
    pref = trainee_service.get_or_create_preferences(db, trainee_id)
    return PreferencesOut(
        graphics_quality=pref.graphics_quality,
        audio_volume=pref.audio_volume,
        mouse_sensitivity=pref.mouse_sensitivity,
        guidance_enabled=pref.guidance_enabled,
        vr_comfort_mode=pref.vr_comfort_mode,
        accessibility=pref.accessibility,
    )


@router.put("/{trainee_id}/preferences", response_model=PreferencesOut)
def update_preferences(trainee_id: int, payload: PreferencesIn, db: Session = Depends(get_db)):
    if trainee_service.get_trainee(db, trainee_id) is None:
        raise HTTPException(status_code=404, detail="Trainee not found")
    pref = trainee_service.update_preferences(db, trainee_id, payload.model_dump(exclude_unset=True))
    return PreferencesOut(
        graphics_quality=pref.graphics_quality,
        audio_volume=pref.audio_volume,
        mouse_sensitivity=pref.mouse_sensitivity,
        guidance_enabled=pref.guidance_enabled,
        vr_comfort_mode=pref.vr_comfort_mode,
        accessibility=pref.accessibility,
    )
