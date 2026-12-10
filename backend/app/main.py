from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .db import Base, SessionLocal, engine
from .routers import concepts, tutor
from .seed import seed


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(engine)  # M8 replaces this with Alembic migrations
    with SessionLocal() as db:
        seed(db)
    yield


app = FastAPI(title="NetLearn API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware, allow_origins=settings.cors_list, allow_methods=["*"], allow_headers=["*"]
)
app.include_router(concepts.router)
app.include_router(tutor.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "llm_chain": settings.llm_chain}
