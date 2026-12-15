import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.main import app
from app.models import LessonReport
from app.routers import reports
from app.seed import seed


@pytest.fixture()
def env():
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    S = sessionmaker(bind=eng, expire_on_commit=False)
    with S() as db:
        seed(db)

    def override():
        db = S()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override
    reports._hits.clear()
    with TestClient(app) as c:
        yield c, S
    app.dependency_overrides.clear()
    if os.path.exists("test.db"):
        os.remove("test.db")


def test_report_is_stored(env):
    c, S = env
    r = c.post("/api/concepts/dns-resolution/reports",
               json={"section": "animation", "step": 3, "message": "TTL should be 300 seconds here", "context": "Step 3"})
    assert r.status_code == 201 and r.json()["status"] == "received"
    with S() as db:
        row = db.scalar(select(LessonReport))
        assert (row.concept_slug, row.section, row.step, row.status) == ("dns-resolution", "animation", 3, "open")
        assert row.message.startswith("TTL should")


def test_unknown_lesson_and_bad_input(env):
    c, _ = env
    assert c.post("/api/concepts/nope/reports", json={"message": "this is wrong"}).status_code == 404
    assert c.post("/api/concepts/osi-model/reports", json={"message": "no"}).status_code == 422          # too short
    assert c.post("/api/concepts/osi-model/reports", json={"message": "x" * 1001}).status_code == 422    # too long
    assert c.post("/api/concepts/osi-model/reports", json={"message": "valid text", "section": "bogus"}).status_code == 422
    assert c.post("/api/concepts/osi-model/reports", json={"message": "valid text", "step": 0}).status_code == 422


def test_rate_limit(env):
    c, _ = env
    for i in range(reports.MAX_REPORTS):
        assert c.post("/api/concepts/osi-model/reports", json={"message": f"report number {i}"}).status_code == 201
    assert c.post("/api/concepts/osi-model/reports", json={"message": "one too many"}).status_code == 429


def test_message_is_trimmed(env):
    c, S = env
    c.post("/api/concepts/osi-model/reports", json={"message": "   needs a fix   "})
    with S() as db:
        assert db.scalar(select(LessonReport)).message == "needs a fix"
