from __future__ import annotations

import datetime as dt

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


class TraineeProfile(Base):
    __tablename__ = "trainee_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)

    sessions: Mapped[list["TrainingSession"]] = relationship(back_populates="trainee")
    preference: Mapped["UserPreference"] = relationship(back_populates="trainee", uselist=False)


class TrainingSession(Base):
    __tablename__ = "training_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    trainee_id: Mapped[int] = mapped_column(ForeignKey("trainee_profiles.id"))
    scenario_id: Mapped[str] = mapped_column(String(64))
    seed: Mapped[int] = mapped_column(Integer)
    guided: Mapped[bool] = mapped_column(default=True)
    started_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    ended_at: Mapped[dt.datetime | None] = mapped_column(DateTime, nullable=True)
    outcome: Mapped[str] = mapped_column(String(20), default="in_progress")
    start_node: Mapped[str] = mapped_column(String(64))

    trainee: Mapped[TraineeProfile] = relationship(back_populates="sessions")
    events: Mapped[list["SessionEvent"]] = relationship(back_populates="session", cascade="all, delete-orphan")
    movement_samples: Mapped[list["MovementSample"]] = relationship(back_populates="session", cascade="all, delete-orphan")
    assessment: Mapped["AssessmentResult"] = relationship(back_populates="session", uselist=False, cascade="all, delete-orphan")


class SessionEvent(Base):
    __tablename__ = "session_events"
    __table_args__ = (UniqueConstraint("session_id", "client_event_id", name="uq_session_client_event"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("training_sessions.id"))
    client_event_id: Mapped[str] = mapped_column(String(64))
    timestamp_s: Mapped[float] = mapped_column(Float)
    kind: Mapped[str] = mapped_column(String(40))
    payload: Mapped[dict] = mapped_column(JSON, default=dict)

    session: Mapped[TrainingSession] = relationship(back_populates="events")


class MovementSample(Base):
    __tablename__ = "movement_samples"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("training_sessions.id"))
    t: Mapped[float] = mapped_column(Float)
    node_id: Mapped[str] = mapped_column(String(64))

    session: Mapped[TrainingSession] = relationship(back_populates="movement_samples")


class AssessmentResult(Base):
    __tablename__ = "assessment_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("training_sessions.id"), unique=True)
    overall_score: Mapped[float] = mapped_column(Float)
    categories: Mapped[dict] = mapped_column(JSON)
    recommendations: Mapped[list] = mapped_column(JSON)
    recommended_path: Mapped[list] = mapped_column(JSON)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)

    session: Mapped[TrainingSession] = relationship(back_populates="assessment")


class DifficultyHistory(Base):
    __tablename__ = "difficulty_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    trainee_id: Mapped[int] = mapped_column(ForeignKey("trainee_profiles.id"))
    level: Mapped[str] = mapped_column(String(20))
    decision: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)


class BenchmarkResult(Base):
    __tablename__ = "benchmark_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)
    rows: Mapped[list] = mapped_column(JSON)
    summary: Mapped[dict] = mapped_column(JSON)


class UserPreference(Base):
    __tablename__ = "user_preferences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    trainee_id: Mapped[int] = mapped_column(ForeignKey("trainee_profiles.id"), unique=True)
    graphics_quality: Mapped[str] = mapped_column(String(10), default="medium")
    audio_volume: Mapped[float] = mapped_column(Float, default=0.8)
    mouse_sensitivity: Mapped[float] = mapped_column(Float, default=1.0)
    guidance_enabled: Mapped[bool] = mapped_column(default=True)
    vr_comfort_mode: Mapped[bool] = mapped_column(default=True)
    accessibility: Mapped[dict] = mapped_column(JSON, default=dict)

    trainee: Mapped[TraineeProfile] = relationship(back_populates="preference")


class Building(Base):
    __tablename__ = "buildings"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(500), default="")
    graph: Mapped[dict] = mapped_column(JSON)
    is_builtin: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)

    scenarios: Mapped[list["CustomScenario"]] = relationship(back_populates="building", cascade="all, delete-orphan")


class CustomScenario(Base):
    __tablename__ = "custom_scenarios"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    building_id: Mapped[str] = mapped_column(ForeignKey("buildings.id"))
    name: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(String(500), default="")
    difficulty: Mapped[str] = mapped_column(String(20), default="intermediate")
    guided: Mapped[bool] = mapped_column(default=True)
    objectives: Mapped[list] = mapped_column(JSON, default=list)
    estimated_minutes: Mapped[int] = mapped_column(Integer, default=5)
    fire_sources: Mapped[list] = mapped_column(JSON)
    npc_count: Mapped[int] = mapped_column(Integer, default=0)
    npc_spawn_node: Mapped[str] = mapped_column(String(64))
    smoke_generation_rate: Mapped[float] = mapped_column(Float, default=0.3)
    scheduled_events: Mapped[list] = mapped_column(JSON, default=list)
    requires_equipment_interaction: Mapped[bool] = mapped_column(default=False)
    seed: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime, default=_now)

    building: Mapped[Building] = relationship(back_populates="scenarios")
