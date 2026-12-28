import logging
import time
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from .config import settings
from .db import Base, SessionLocal, engine, get_db
from .routers import admin, auth, concepts, me, paths, tutor
from .seed import seed

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("netlearn")
VERSION = "0.8.0"


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.is_production and not settings.secret_key:
        # without a fixed key, every restart would log every user out, and the key file would be lost on free hosting
        raise RuntimeError("SECRET_KEY must be set when ENVIRONMENT=production")
    Base.metadata.create_all(engine)  # creates missing tables. Alembic migrations can replace this when tables start to change
    with SessionLocal() as db:
        seed(db)
    yield


app = FastAPI(
    title="NetLearn API", version=VERSION, lifespan=lifespan,
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None, openapi_url=None if settings.is_production else "/openapi.json",
)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_list, allow_methods=["*"], allow_headers=["*"])

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
}


@app.middleware("http")
async def headers_and_access_log(request: Request, call_next):
    started = time.perf_counter()
    response = await call_next(request)
    for key, value in SECURITY_HEADERS.items():
        response.headers.setdefault(key, value)
    if request.url.path.startswith(("/api/auth", "/api/me", "/api/admin")):
        response.headers["Cache-Control"] = "no-store"          # never cache anything personal
    if request.url.path != "/api/health":                       # the health check runs every few minutes: keep logs readable
        # only the path is logged: no query text, no request bodies, no tokens
        log.info("%s %s -> %s (%d ms)", request.method, request.url.path, response.status_code, (time.perf_counter() - started) * 1000)
    return response


for router in (concepts.router, tutor.router):
    app.include_router(router)
for router in (auth.router, me.router, paths.router, admin.router):
    app.include_router(router, prefix="/api")


@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    """Used by the hosting platform and uptime monitors. Returns 503 if the database cannot be reached."""
    try:
        db.execute(text("SELECT 1"))
        ok = True
    except Exception:  # noqa: BLE001
        ok = False
    body = {"status": "ok" if ok else "degraded", "database": "up" if ok else "down", "version": VERSION}
    if not settings.is_production:
        body["llm_chain"] = settings.llm_chain
    return JSONResponse(body, status_code=200 if ok else 503)
