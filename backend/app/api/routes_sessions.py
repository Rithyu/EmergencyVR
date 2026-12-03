from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.schemas.schemas import (
    AssessmentOut,
    CategoryOut,
    EventBatchIn,
    EventBatchOut,
    MovementBatchIn,
    ReplayOut,
    SessionCompleteIn,
    SessionCreate,
    SessionOut,
)
from app.services import session_service

router = APIRouter(prefix="/sessions", tags=["sessions"])


@router.post("", response_model=SessionOut)
def create_session(payload: SessionCreate, db: Session = Depends(get_db)):
    try:
        session, route = session_service.create_session(db, payload.trainee_id, payload.scenario_id, payload.start_node)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown scenario: {payload.scenario_id}")
    return SessionOut(
        id=session.id,
        scenario_id=session.scenario_id,
        seed=session.seed,
        guided=session.guided,
        start_node=session.start_node,
        outcome=session.outcome,
        initial_route=session_service.route_to_out(route),
    )


@router.post("/{session_id}/events", response_model=EventBatchOut)
def post_events(session_id: int, payload: EventBatchIn, db: Session = Depends(get_db)):
    accepted, duplicates = session_service.add_events(db, session_id, payload.events)
    return EventBatchOut(accepted=accepted, duplicates=duplicates)


@router.post("/{session_id}/movement")
def post_movement(session_id: int, payload: MovementBatchIn, db: Session = Depends(get_db)):
    count = session_service.add_movement(db, session_id, payload.samples)
    return {"accepted": count}


@router.post("/{session_id}/complete", response_model=AssessmentOut)
def complete_session(session_id: int, payload: SessionCompleteIn, db: Session = Depends(get_db)):
    try:
        assessment = session_service.complete_session(db, session_id, payload.outcome)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return AssessmentOut(
        session_id=session_id,
        overall_score=assessment.overall_score,
        categories={k: CategoryOut(**v) for k, v in assessment.categories.items()},
        recommendations=assessment.recommendations,
        recommended_path=assessment.recommended_path,
    )


@router.get("/{session_id}/assessment", response_model=AssessmentOut)
def get_assessment(session_id: int, db: Session = Depends(get_db)):
    assessment = session_service.get_assessment(db, session_id)
    if assessment is None:
        raise HTTPException(status_code=404, detail="No assessment yet for this session")
    return AssessmentOut(
        session_id=session_id,
        overall_score=assessment.overall_score,
        categories={k: CategoryOut(**v) for k, v in assessment.categories.items()},
        recommendations=assessment.recommendations,
        recommended_path=assessment.recommended_path,
    )


@router.get("/{session_id}/replay", response_model=ReplayOut)
def get_replay(session_id: int, db: Session = Depends(get_db)):
    try:
        return session_service.get_replay(db, session_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
