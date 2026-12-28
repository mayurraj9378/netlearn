from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from .config import settings

url = settings.sqlalchemy_url
if url.startswith("sqlite"):
    engine = create_engine(url, connect_args={"check_same_thread": False}, pool_pre_ping=True)
else:
    # small pool for free database plans; pre-ping and recycling cope with a database that goes to sleep when idle
    engine = create_engine(url, pool_pre_ping=True, pool_size=3, max_overflow=2, pool_recycle=240)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
