from __future__ import annotations

import datetime as dt
import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.building_validator import validate_building_graph
from app.core.graph import BuildingGraph, get_building_graph, parse_building_graph
from app.models.models import Building, CustomScenario
from app.schemas.schemas import BuildingCreate, BuildingDetailOut, BuildingSummaryOut, RoomSummaryOut

DEFAULT_BUILDING_ID = "default"


def _slug(name: str) -> str:
    base = "".join(c if c.isalnum() else "-" for c in name.lower()).strip("-")
    base = base or "building"
    return f"{base[:40]}-{secrets.token_hex(3)}"


def _default_summary() -> BuildingSummaryOut:
    raw = _default_graph_raw()
    floors = {n.get("floor") for n in raw.get("nodes", [])}
    return BuildingSummaryOut(
        id=DEFAULT_BUILDING_ID,
        name="Engineering College (Default)",
        description="The built-in two-floor engineering college building used by the official scenarios.",
        is_builtin=True,
        room_count=len(raw.get("rooms", [])),
        floor_count=len(floors),
        created_at="",
    )


def list_buildings(db: Session) -> list[BuildingSummaryOut]:
    rows = db.scalars(select(Building).order_by(Building.created_at.desc())).all()
    out = [_default_summary()]
    for row in rows:
        out.append(_row_summary(row))
    return out


def _row_summary(row: Building) -> BuildingSummaryOut:
    raw = row.graph
    floors = {n.get("floor") for n in raw.get("nodes", [])}
    return BuildingSummaryOut(
        id=row.id,
        name=row.name,
        description=row.description,
        is_builtin=row.is_builtin,
        room_count=len(raw.get("rooms", [])),
        floor_count=len(floors),
        created_at=row.created_at.isoformat(),
    )


def get_building(db: Session, building_id: str) -> BuildingDetailOut:
    if building_id == DEFAULT_BUILDING_ID:
        graph_raw = _default_graph_raw()
        summary = _default_summary()
        rooms = [
            RoomSummaryOut(id=r["id"], name=r["name"], floor=r["floor"], flammable=r.get("flammable", "none"))
            for r in graph_raw.get("rooms", [])
        ]
        return BuildingDetailOut(**summary.model_dump(), graph=graph_raw, rooms=rooms)

    row = db.get(Building, building_id)
    if row is None:
        raise KeyError(f"Unknown building: {building_id}")
    summary = _row_summary(row)
    rooms = [
        RoomSummaryOut(id=r["id"], name=r.get("name", r["id"]), floor=r["floor"], flammable=r.get("flammable", "none"))
        for r in row.graph.get("rooms", [])
    ]
    return BuildingDetailOut(**summary.model_dump(), graph=row.graph, rooms=rooms)


def _default_graph_raw() -> dict:
    import json

    from app.core.graph import ASSET_PATH

    with open(ASSET_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def create_building(db: Session, payload: BuildingCreate) -> BuildingDetailOut:
    errors = validate_building_graph(payload.graph)
    if errors:
        raise ValueError("; ".join(errors))

    row = Building(
        id=_slug(payload.name),
        name=payload.name,
        description=payload.description,
        graph=payload.graph,
        is_builtin=False,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return get_building(db, row.id)


def delete_building(db: Session, building_id: str) -> None:
    if building_id == DEFAULT_BUILDING_ID:
        raise ValueError("The default building cannot be deleted.")
    row = db.get(Building, building_id)
    if row is None:
        raise KeyError(f"Unknown building: {building_id}")
    db.delete(row)
    db.commit()


def resolve_graph(db: Session, building_id: str) -> BuildingGraph:
    if building_id == DEFAULT_BUILDING_ID:
        return get_building_graph()
    row = db.get(Building, building_id)
    if row is None:
        raise KeyError(f"Unknown building: {building_id}")
    return parse_building_graph(row.graph)


def create_custom_scenario(
    db: Session,
    building_id: str,
    name: str,
    description: str,
    difficulty: str,
    guided: bool,
    objectives: list[str],
    estimated_minutes: int,
    fire_sources: list[dict],
    npc_count: int,
    npc_spawn_node: str,
    smoke_generation_rate: float,
    requires_equipment_interaction: bool,
) -> CustomScenario:
    if building_id != DEFAULT_BUILDING_ID and db.get(Building, building_id) is None:
        raise KeyError(f"Unknown building: {building_id}")

    row = CustomScenario(
        id=f"custom-{secrets.token_hex(5)}",
        building_id=building_id,
        name=name,
        description=description,
        difficulty=difficulty,
        guided=guided,
        objectives=objectives,
        estimated_minutes=estimated_minutes,
        fire_sources=fire_sources,
        npc_count=npc_count,
        npc_spawn_node=npc_spawn_node,
        smoke_generation_rate=smoke_generation_rate,
        scheduled_events=[],
        requires_equipment_interaction=requires_equipment_interaction,
        seed=secrets.randbits(31),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def list_custom_scenarios(db: Session, building_id: str) -> list[CustomScenario]:
    return list(db.scalars(select(CustomScenario).where(CustomScenario.building_id == building_id)).all())


def get_custom_scenario(db: Session, scenario_id: str) -> CustomScenario | None:
    return db.get(CustomScenario, scenario_id)
