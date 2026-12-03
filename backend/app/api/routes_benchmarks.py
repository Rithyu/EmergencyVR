from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.schemas.schemas import BenchmarkDetailOut, BenchmarkSummaryOut
from app.services import benchmark_service

router = APIRouter(prefix="/benchmarks", tags=["benchmarks"])


@router.post("/run", response_model=BenchmarkDetailOut)
def run_benchmark(db: Session = Depends(get_db)):
    result = benchmark_service.run_and_store(db)
    return BenchmarkDetailOut(
        id=result.id,
        created_at=result.created_at.isoformat(),
        summary=result.summary,
        row_count=len(result.rows),
        rows=result.rows,
    )


@router.get("/latest", response_model=BenchmarkDetailOut)
def latest_benchmark(db: Session = Depends(get_db)):
    result = benchmark_service.get_latest(db)
    if result is None:
        raise HTTPException(status_code=404, detail="No benchmark has been run yet")
    return BenchmarkDetailOut(
        id=result.id,
        created_at=result.created_at.isoformat(),
        summary=result.summary,
        row_count=len(result.rows),
        rows=result.rows,
    )


@router.get("/summary", response_model=BenchmarkSummaryOut)
def latest_benchmark_summary(db: Session = Depends(get_db)):
    result = benchmark_service.get_latest(db)
    if result is None:
        raise HTTPException(status_code=404, detail="No benchmark has been run yet")
    return BenchmarkSummaryOut(
        id=result.id, created_at=result.created_at.isoformat(), summary=result.summary, row_count=len(result.rows)
    )
