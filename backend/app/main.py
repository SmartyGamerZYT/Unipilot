from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.wsgi import WSGIMiddleware
from backend.face_monitor.app import app as face_monitor_app
from sqlalchemy import text, inspect
from backend.app.core.config import settings
from backend.app.core.database import engine, Base
from backend.app.routers.workspace_data import router as workspace_data_router
import backend.app.models  # Import all models to ensure metadata registration

# Import Routers
from backend.app.routers import (
    auth,
    attendance,
    activities,
    importer,
    copilot,
    resume,
    planner,
    admin,
    subscriptions,
    portfolio,
    battle,
    ace,
    live_vc,
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Auto-create all database tables on startup
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        user_columns = await conn.run_sync(
            lambda sync_conn: {column["name"] for column in inspect(sync_conn).get_columns("users")}
        )
        if "profile_extra" not in user_columns:
            await conn.execute(text("ALTER TABLE users ADD COLUMN profile_extra TEXT NOT NULL DEFAULT '{}'"))
        summary_columns = await conn.run_sync(
            lambda sync_conn: {column["name"] for column in inspect(sync_conn).get_columns("ace_topic_summaries")}
        )
        if "quiz_questions" not in summary_columns:
            await conn.execute(text("ALTER TABLE ace_topic_summaries ADD COLUMN quiz_questions JSON DEFAULT '[]'"))
    yield
    # Teardown
    await engine.dispose()

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="High-performance autonomous backend for UniPilot â€” Smart Attendance, Unified Activity Feed, Certificate/GitHub Importers, and Living Career Profile.",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Middleware configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(attendance.router, prefix=settings.API_V1_STR)
app.include_router(activities.router, prefix=settings.API_V1_STR)
app.include_router(importer.router, prefix=settings.API_V1_STR)
app.include_router(copilot.router, prefix=settings.API_V1_STR)
app.include_router(resume.router, prefix=settings.API_V1_STR)
app.include_router(planner.router, prefix=settings.API_V1_STR)
app.include_router(admin.router, prefix=settings.API_V1_STR)
app.include_router(subscriptions.router, prefix=settings.API_V1_STR)
app.include_router(portfolio.router, prefix=settings.API_V1_STR)
app.include_router(battle.router, prefix=settings.API_V1_STR)
app.include_router(ace.router)
app.include_router(live_vc.router)
app.include_router(workspace_data_router)
app.mount("/api/health-monitor", WSGIMiddleware(face_monitor_app), name="health-monitor")

@app.get("/")
async def root():
    return {
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "online",
        "docs": "/docs",
        "api_v1": settings.API_V1_STR
    }

@app.get("/api/health")
async def health_check():
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Database connection failed") from exc

    database = "postgresql" if "postgresql" in str(engine.url) else "sqlite"
    return {
        "status": "healthy",
        "database": database,
        "auth_mode": "Local JWT with database user storage"
    }

