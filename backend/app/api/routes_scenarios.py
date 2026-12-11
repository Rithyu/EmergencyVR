from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.services import scenario_service
from app.services.scenario_service import list_scenario_out

router = APIRouter(prefix="/scenarios", tags=["scenarios"])


@router.get("")
def list_scenarios():
    return list_scenario_out()


@router.get("/{scenario_id}")
def get_scenario(scenario_id: str, db: Session = Depends(get_db)):
    try:
        return scenario_service.to_scenario_out(scenario_service.resolve_scenario(db, scenario_id))
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown scenario: {scenario_id}")


@router.get("/{scenario_id}/full")
def get_scenario_full(scenario_id: str, db: Session = Depends(get_db)):
    """Full simulation parameters (fire sources, scheduled events) for the
    frontend's real-time client-side simulation to bootstrap from - keeps the
    scenario definition single-sourced in backend/app/core/scenario.py (built-in)
    or the custom_scenarios table (user-created, via a custom building)."""
    try:
        return scenario_service.to_scenario_full_out(scenario_service.resolve_scenario(db, scenario_id))
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown scenario: {scenario_id}")
