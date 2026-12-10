import os

os.environ["DATABASE_URL"] = "sqlite:///./test.db"

import pytest
from fastapi.testclient import TestClient

from app import llm
from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:  # runs lifespan -> creates tables + seeds
        yield c
    if os.path.exists("test.db"):
        os.remove("test.db")


def test_health(client):
    assert client.get("/api/health").json()["status"] == "ok"


def test_list_and_detail(client):
    items = client.get("/api/concepts").json()
    assert len(items) >= 3
    d = client.get("/api/concepts/osi-model").json()
    assert d["diagram"].startswith("flowchart")
    assert client.get("/api/concepts/nope").status_code == 404


def test_search_ranks_relevant_first(client):
    r = client.get("/api/search", params={"q": "how does syn ack handshake work"}).json()
    assert r and r[0]["slug"] == "tcp-three-way-handshake"
    assert client.get("/api/search", params={"q": "dns"}).json()[0]["slug"] == "dns-resolution"
    assert client.get("/api/search", params={"q": "zzzzqq"}).json() == []


def test_tutor_uses_context_and_returns_sources(client, monkeypatch):
    seen = {}

    def fake_chat(messages):
        seen["prompt"] = messages[-1]["content"]
        return "stub answer", "fake/model"

    monkeypatch.setattr(llm, "chat", fake_chat)
    r = client.post("/api/tutor/ask", json={"question": "why is DNS cached?", "concept_slug": "dns-resolution"})
    body = r.json()
    assert r.status_code == 200 and body["answer"] == "stub answer"
    assert body["sources"][0]["slug"] == "dns-resolution"
    assert "TTL" in seen["prompt"]


def test_tutor_503_when_no_model(client, monkeypatch):
    def boom(messages):
        raise llm.LLMUnavailable("no key")

    monkeypatch.setattr(llm, "chat", boom)
    assert client.post("/api/tutor/ask", json={"question": "what is ip"}).status_code == 503
