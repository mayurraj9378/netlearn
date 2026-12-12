import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import llm, semantic
from app.db import Base, get_db
from app.main import app
from app.models import Concept
from app.seed import seed


@pytest.fixture(scope="module")
def client():
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    S = sessionmaker(bind=eng, expire_on_commit=False)
    with S() as db:
        seed(db)
        db.add(Concept(slug="dhcp", title="DHCP", category="Application", level="beginner",
                       summary="DHCP hands out IP addresses automatically.",
                       theory="DORA: Discover, Offer, Request, Acknowledge.", example="", diagram=""))
        db.commit()

    def override():
        db = S()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    if os.path.exists("test.db"):
        os.remove("test.db")


def top(client, q, **params):
    r = client.get("/api/search", params={"q": q, **params}).json()
    return r[0]["slug"] if r else None


def test_exact_and_title(client):
    assert top(client, "osi") == "osi-model"
    assert top(client, "dns") == "dns-resolution"
    assert top(client, "dhcp") == "dhcp"


def test_typos(client):
    assert top(client, "hanshake") == "tcp-three-way-handshake"
    assert top(client, "domian name") == "dns-resolution"


def test_synonyms_and_phrases(client):
    assert top(client, "how do computers find websites") == "dns-resolution"
    assert top(client, "syn ack") == "tcp-three-way-handshake"
    assert top(client, "how does syn ack handshake work") == "tcp-three-way-handshake"
    assert top(client, "automatic ip address") == "dhcp"


def test_plural_and_prefix(client):
    assert top(client, "handshakes") == "tcp-three-way-handshake"
    assert top(client, "resolv") == "dns-resolution"


def test_nonsense_returns_nothing(client):
    assert client.get("/api/search", params={"q": "zzzzqq"}).json() == []


def test_smart_fallback_marks_ai(client, monkeypatch):
    semantic._cache.clear()
    monkeypatch.setattr(llm, "chat", lambda m, **kw: ('Here: ["osi-model", "nope"]', "fake/m"))
    r = client.get("/api/search", params={"q": "xyzzy plugh", "smart": True}).json()
    assert [h["slug"] for h in r] == ["osi-model"] and r[0]["via"] == "ai"
    # without smart there is no AI call
    assert client.get("/api/search", params={"q": "xyzzy plugh"}).json() == []


def test_smart_survives_llm_outage(client, monkeypatch):
    semantic._cache.clear()

    def boom(m, **kw):
        raise llm.LLMUnavailable("down")

    monkeypatch.setattr(llm, "chat", boom)
    r = client.get("/api/search", params={"q": "qqq xzxz", "smart": True})
    assert r.status_code == 200 and r.json() == []


def test_smart_not_called_when_keyword_match_is_strong(client, monkeypatch):
    def fail(m, **kw):
        raise AssertionError("LLM should not be called")

    monkeypatch.setattr(llm, "chat", fail)
    assert client.get("/api/search", params={"q": "dns", "smart": True}).json()[0]["slug"] == "dns-resolution"


def test_related(client):
    r = client.get("/api/concepts/dns-resolution/related")
    assert r.status_code == 200
    assert "dhcp" in [x["slug"] for x in r.json()]  # from RELATED map, only existing lessons
    assert client.get("/api/concepts/nope/related").status_code == 404
