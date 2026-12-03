from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .database import init_db
from .routers import admin, analyze, feedback, reports, rules
from .services.rule_engine import sync_rules_from_yaml


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    sync_rules_from_yaml()
    yield


settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="Modular rule-based phishing and scam screening API for URLs, images/screenshots, and short videos.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(analyze.router)
app.include_router(reports.router)
app.include_router(rules.router)
app.include_router(admin.router)
app.include_router(feedback.router)


@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "ok", "service": "risklens-backend", "env": settings.env}
