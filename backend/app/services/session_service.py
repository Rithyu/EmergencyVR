from __future__ import annotations

import datetime as dt

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.assessment import derive_metrics, score_session
from app.core.pathfinding import RouteResult
from app.core.simulation import ScenarioRun, verify_session
from app.models.models import AssessmentResult, MovementSample, SessionEvent, TrainingSession
from app.schemas.schemas import EventIn, MovementSampleIn, RouteOut
from app.services import building_service, scenario_service


def create_session(db: Session, trainee_id: int, scenario_id: str, start_node: str) -> tuple[TrainingSession, RouteResult]:
    scenario = scenario_service.resolve_scenario(db, scenario_id)
    graph = building_service.resolve_graph(db, scenario.building_id)
    run = ScenarioRun.start(scenario, graph=graph)
    initial_route = run.route_from(start_node)

    session = TrainingSession(
        trainee_id=trainee_id,
        scenario_id=scenario_id,
        seed=scenario.seed,
        guided=scenario.guided,
        start_node=start_node,
        outcome="in_progress",
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session, initial_route


def route_to_out(route: RouteResult) -> RouteOut:
    return RouteOut(
        reachable=route.reachable,
        path=route.path,
        goal=route.goal,
        total_distance=route.total_distance,
        hazard_exposure=route.hazard_exposure,
        reason=route.reason,
    )


def add_events(db: Session, session_id: int, events: list[EventIn]) -> tuple[int, int]:
    accepted, duplicates = 0, 0
    for e in events:
        row = SessionEvent(
            session_id=session_id,
            client_event_id=e.client_event_id,
            timestamp_s=e.timestamp_s,
            kind=e.kind,
            payload=e.payload,
        )
        db.add(row)
        try:
            db.commit()
            accepted += 1
        except IntegrityError:
            db.rollback()
            duplicates += 1
    return accepted, duplicates


def add_movement(db: Session, session_id: int, samples: list[MovementSampleIn]) -> int:
    for s in samples:
        db.add(MovementSample(session_id=session_id, t=s.t, node_id=s.node_id))
    db.commit()
    return len(samples)


def complete_session(db: Session, session_id: int, outcome: str) -> AssessmentResult:
    session = db.get(TrainingSession, session_id)
    if session is None:
        raise ValueError(f"Session {session_id} not found")

    scenario = scenario_service.resolve_scenario(db, session.scenario_id)
    graph = building_service.resolve_graph(db, scenario.building_id)

    movement_log = [
        {"t": m.t, "node_id": m.node_id}
        for m in db.scalars(select(MovementSample).where(MovementSample.session_id == session_id)).all()
    ]
    interaction_log = [
        {"t": e.timestamp_s, "kind": e.kind, "payload": e.payload}
        for e in db.scalars(select(SessionEvent).where(SessionEvent.session_id == session_id)).all()
    ]
    interaction_log.append({"t": interaction_log[-1]["t"] if interaction_log else 0.0, "kind": "session_end", "payload": {"outcome": outcome}})

    events, recommended_path, optimal_distance = verify_session(
        scenario, movement_log, interaction_log, start_node=session.start_node, graph=graph
    )
    metrics = derive_metrics(events, graph, scenario)
    result = score_session(metrics, scenario, recommended_path, optimal_distance)

    assessment = AssessmentResult(
        session_id=session_id,
        overall_score=result.overall_score,
        categories={k: {"score": v.score, "weight": v.weight, "detail": v.detail} for k, v in result.categories.items()},
        recommendations=result.recommendations,
        recommended_path=recommended_path,
    )
    db.add(assessment)
    session.outcome = metrics.outcome
    session.ended_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    db.refresh(assessment)
    return assessment


def get_assessment(db: Session, session_id: int) -> AssessmentResult | None:
    return db.scalar(select(AssessmentResult).where(AssessmentResult.session_id == session_id))


def get_replay(db: Session, session_id: int) -> dict:
    session = db.get(TrainingSession, session_id)
    if session is None:
        raise ValueError(f"Session {session_id} not found")
    scenario = scenario_service.resolve_scenario(db, session.scenario_id)
    graph = building_service.resolve_graph(db, scenario.building_id)

    movement = [
        {"t": m.t, "node_id": m.node_id}
        for m in db.scalars(select(MovementSample).where(MovementSample.session_id == session_id)).all()
    ]
    events = [
        {"client_event_id": e.client_event_id, "timestamp_s": e.timestamp_s, "kind": e.kind, "payload": e.payload}
        for e in db.scalars(select(SessionEvent).where(SessionEvent.session_id == session_id)).all()
    ]

    duration = max([m["t"] for m in movement] + [e["timestamp_s"] for e in events] + [10.0])
    from app.core.simulation import run_timeline

    timeline = run_timeline(scenario, duration_s=duration, start_node=session.start_node, graph=graph)
    hazard_timeline = [
        {
            "t": snap.t,
            "fire_intensity": snap.fire_intensity,
            "smoke_density": snap.smoke_density,
            "congestion": snap.congestion,
            "blocked_edges": sorted(snap.blocked_edges),
        }
        for snap in timeline
    ]

    assessment = get_assessment(db, session_id)
    recommended_path = assessment.recommended_path if assessment else []

    return {
        "session_id": session_id,
        "movement": movement,
        "events": events,
        "hazard_timeline": hazard_timeline,
        "recommended_path": recommended_path,
    }
