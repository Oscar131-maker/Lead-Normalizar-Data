import logging
import os
import time

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app import models  # noqa: F401 - ensures models are registered on Base
from app.config import settings
from app.database import Base, engine
from app.routers import auth, sessions

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("app")

app = FastAPI(title="Data Normalizer API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    # Baseline hardening headers — reduce the app's exposed attack surface
    # (clickjacking, MIME sniffing, referrer leakage) regardless of what
    # the hosting platform's edge/proxy does or doesn't set.
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    if settings.ENV == "production":
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"
    return response


app.include_router(auth.router)
app.include_router(sessions.router)


def _create_tables_with_retry(retries: int = 5, delay_seconds: float = 2.0) -> None:
    # Railway's managed Postgres can take a moment to accept connections
    # right after a deploy; retry instead of crashing the whole app.
    last_error: Exception | None = None
    for attempt in range(1, retries + 1):
        try:
            Base.metadata.create_all(bind=engine)
            logger.info("Database tables ready (attempt %s).", attempt)
            return
        except Exception as exc:  # noqa: BLE001
            last_error = exc
            logger.warning("DB not ready yet (attempt %s/%s): %s", attempt, retries, exc)
            time.sleep(delay_seconds)
    logger.error("Could not initialize database tables: %s", last_error)


@app.on_event("startup")
def on_startup() -> None:
    _create_tables_with_retry()


@app.get("/health")
def health():
    return {"status": "ok", "env": settings.ENV}


# Serve the built React SPA from the same container when the dist exists.
# API routes and /health are registered before this mount, so they take precedence.
dist_dir = "/app/dist"
if os.path.isdir(dist_dir):
    app.mount("/", StaticFiles(directory=dist_dir, html=True), name="static")
