from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, db_session_scope, engine
from app.routers import analytics, auth, claims, listings, restaurants
from app.scheduler import shutdown_scheduler, start_scheduler
from app.seed import seed_demo_data

logging.basicConfig(level=logging.INFO)
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    if settings.auto_seed_demo_data:
        with db_session_scope() as db:
            seed_demo_data(db)
    start_scheduler()
    try:
        yield
    finally:
        shutdown_scheduler()


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "Real-time digital intermediary connecting commercial kitchens with verified welfare "
        "operators via automated closing prompts, geospatial discovery, atomic claiming, and PIN handoff."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(restaurants.router)
app.include_router(listings.router)
app.include_router(claims.router)
app.include_router(analytics.router)


@app.get("/api/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": settings.app_name}
