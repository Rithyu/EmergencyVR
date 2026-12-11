from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import routes_benchmarks, routes_buildings, routes_health, routes_scenarios, routes_sessions, routes_trainees
from app.database.session import init_db


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="EmergencyVR Training Backend", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5190", "http://127.0.0.1:5190"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(routes_health.router, prefix="/api")
app.include_router(routes_scenarios.router, prefix="/api")
app.include_router(routes_trainees.router, prefix="/api")
app.include_router(routes_sessions.router, prefix="/api")
app.include_router(routes_benchmarks.router, prefix="/api")
app.include_router(routes_buildings.router, prefix="/api")
