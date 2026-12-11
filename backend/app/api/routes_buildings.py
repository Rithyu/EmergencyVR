from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.building_validator import validate_building_graph
from app.schemas.schemas import (
    BuildingCreate,
    BuildingDetailOut,
    BuildingSummaryOut,
    BuildingValidateIn,
    BuildingValidateOut,
    CustomScenarioCreate,
    ScenarioFullOut,
)
from app.services import building_service, scenario_service

router = APIRouter(prefix="/buildings", tags=["buildings"])


@router.get("", response_model=list[BuildingSummaryOut])
def list_buildings(db: Session = Depends(get_db)):
    return building_service.list_buildings(db)


@router.post("/validate", response_model=BuildingValidateOut)
def validate_building(payload: BuildingValidateIn):
    errors = validate_building_graph(payload.graph)
    nodes = payload.graph.get("nodes", []) if isinstance(payload.graph, dict) else []
    rooms = payload.graph.get("rooms", []) if isinstance(payload.graph, dict) else []
    floors = {n.get("floor") for n in nodes if isinstance(n, dict)}
    return BuildingValidateOut(
        valid=len(errors) == 0,
        errors=errors,
        room_count=len(rooms) if isinstance(rooms, list) else 0,
        floor_count=len(floors),
        exit_count=sum(1 for n in nodes if isinstance(n, dict) and n.get("type") == "exit"),
        assembly_count=sum(1 for n in nodes if isinstance(n, dict) and n.get("type") == "assembly"),
    )


@router.post("", response_model=BuildingDetailOut)
def create_building(payload: BuildingCreate, db: Session = Depends(get_db)):
    try:
        return building_service.create_building(db, payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/{building_id}", response_model=BuildingDetailOut)
def get_building(building_id: str, db: Session = Depends(get_db)):
    try:
        return building_service.get_building(db, building_id)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown building: {building_id}")


@router.delete("/{building_id}", status_code=204)
def delete_building(building_id: str, db: Session = Depends(get_db)):
    try:
        building_service.delete_building(db, building_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown building: {building_id}")


@router.get("/{building_id}/scenarios", response_model=list[ScenarioFullOut])
def list_building_scenarios(building_id: str, db: Session = Depends(get_db)):
    rows = building_service.list_custom_scenarios(db, building_id)
    return [scenario_service.to_scenario_full_out(scenario_service.custom_scenario_to_config(r)) for r in rows]


@router.post("/{building_id}/scenarios", response_model=ScenarioFullOut)
def create_building_scenario(building_id: str, payload: CustomScenarioCreate, db: Session = Depends(get_db)):
    try:
        row = building_service.create_custom_scenario(
            db,
            building_id=building_id,
            name=payload.name,
            description=payload.description,
            difficulty=payload.difficulty,
            guided=payload.guided,
            objectives=payload.objectives,
            estimated_minutes=payload.estimated_minutes,
            fire_sources=[fs.model_dump() for fs in payload.fire_sources],
            npc_count=payload.npc_count,
            npc_spawn_node=payload.npc_spawn_node,
            smoke_generation_rate=payload.smoke_generation_rate,
            requires_equipment_interaction=payload.requires_equipment_interaction,
        )
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Unknown building: {building_id}")
    return scenario_service.to_scenario_full_out(scenario_service.custom_scenario_to_config(row))
