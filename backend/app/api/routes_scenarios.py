from fastapi import APIRouter, HTTPException

from app.services.scenario_service import get_scenario_full_out, get_scenario_out, list_scenario_out

router = APIRouter(prefix="/scenarios", tags=["scenarios"])


@router.get("")
def list_scenarios():
    return list_scenario_out()


@router.get("/{scenario_id}")
def get_scenario(scenario_id: str):
    try:
        return get_scenario_out(scenario_id)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown scenario: {scenario_id}")


@router.get("/{scenario_id}/full")
def get_scenario_full(scenario_id: str):
    """Full simulation parameters (fire sources, scheduled events) for the
    frontend's real-time client-side simulation to bootstrap from - keeps the
    scenario definition single-sourced in backend/app/core/scenario.py."""
    try:
        return get_scenario_full_out(scenario_id)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown scenario: {scenario_id}")
