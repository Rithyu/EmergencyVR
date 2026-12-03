from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.benchmark import rows_to_dicts, run_full_suite, summarize
from app.models.models import BenchmarkResult


def run_and_store(db: Session) -> BenchmarkResult:
    rows = run_full_suite()
    row_dicts = rows_to_dicts(rows)
    summary = summarize(rows)
    result = BenchmarkResult(rows=row_dicts, summary=summary)
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


def get_latest(db: Session) -> BenchmarkResult | None:
    return db.scalar(select(BenchmarkResult).order_by(BenchmarkResult.created_at.desc()))
