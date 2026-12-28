import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import llm
from app.config import Settings, settings
from app.db import Base, get_db
from app.main import app
from app.routers import concepts as concepts_router
from app.routers import tutor as tutor_router
from app.seed import seed

PW = "correct horse battery"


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
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    if os.path.exists("test.db"):
        os.remove("test.db")


def signup(c, email):
    return c.post("/api/auth/register", json={"email": email, "password": PW}).json()


def bearer(data):
    return {"Authorization": f"Bearer {data['token']}"}


# ------------------------------------------------------------------ settings
def test_database_url_is_fixed_for_the_postgres_driver():
    def url(value):
        return Settings(_env_file=None, database_url=value).sqlalchemy_url

    assert url("postgres://u:p@host/db") == "postgresql+psycopg://u:p@host/db"
    assert url("postgresql://u:p@host/db?sslmode=require") == "postgresql+psycopg://u:p@host/db?sslmode=require"
    assert url("postgresql+psycopg://u:p@host/db") == "postgresql+psycopg://u:p@host/db"
    assert url("sqlite:///./x.db") == "sqlite:///./x.db"


def test_admin_ids_cors_and_environment_parsing():
    s = Settings(_env_file=None, admin_user_ids=" 1, 2 ,x,,", cors_origins="https://a.netlify.app/, http://localhost:5173",
                 environment=" Production ")
    assert s.admin_ids == {1, 2} and s.is_production
    assert s.cors_list == ["https://a.netlify.app", "http://localhost:5173"]       # trailing slash removed
    assert Settings(_env_file=None).admin_ids == set() and not Settings(_env_file=None).is_production


def test_production_refuses_to_start_without_a_secret_key(monkeypatch):
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(settings, "secret_key", "")
    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        with TestClient(app):
            pass
    monkeypatch.setattr(settings, "secret_key", "a-real-secret-for-this-test")
    with TestClient(app) as c:                                                      # starts fine with a key
        assert c.get("/api/health").status_code == 200
    if os.path.exists("test.db"):
        os.remove("test.db")


# ------------------------------------------------------------------ health and headers
def test_health_reports_ok_and_hides_internals_in_production(env, monkeypatch):
    body = env.get("/api/health").json()
    assert body["status"] == "ok" and body["database"] == "up" and "llm_chain" in body
    monkeypatch.setattr(settings, "environment", "production")
    assert "llm_chain" not in env.get("/api/health").json()


def test_health_returns_503_when_the_database_is_down(env):
    class Broken:
        def execute(self, *a, **k):
            raise RuntimeError("database is down")

    def broken():
        yield Broken()

    app.dependency_overrides[get_db] = broken
    r = env.get("/api/health")
    assert r.status_code == 503 and r.json()["database"] == "down"


def test_security_headers_and_no_caching_of_personal_data(env):
    r = env.get("/api/concepts")
    assert r.headers["x-content-type-options"] == "nosniff" and r.headers["x-frame-options"] == "DENY"
    assert r.headers["referrer-policy"] == "no-referrer"
    assert "cache-control" not in r.headers
    assert env.get("/api/me/progress").headers["cache-control"] == "no-store"


# ------------------------------------------------------------------ rate limits protect the free AI quota
def test_tutor_has_separate_hourly_limits_for_guests_and_members(env, monkeypatch):
    monkeypatch.setattr(tutor_router.guest_limit, "limit", 2)
    monkeypatch.setattr(tutor_router.user_limit, "limit", 3)
    monkeypatch.setattr(llm, "chat", lambda messages, **kw: ("answer", "fake/model"))
    ask = lambda headers=None: env.post("/api/tutor/ask", json={"question": "What is DNS?"}, headers=headers or {})
    assert ask().status_code == 200 and ask().status_code == 200
    blocked = ask()
    assert blocked.status_code == 429 and "Log in for more" in blocked.json()["detail"]
    member = bearer(signup(env, "ada@example.com"))
    assert [ask(member).status_code for _ in range(3)] == [200, 200, 200]          # a guest being blocked does not block members
    assert ask(member).status_code == 429


def test_ai_search_is_limited_but_normal_search_is_not(env, monkeypatch):
    monkeypatch.setattr(concepts_router.smart_limit, "limit", 1)
    monkeypatch.setattr(llm, "chat", lambda messages, **kw: ('["osi-model"]', "fake/model"))
    assert env.get("/api/search", params={"q": "xyzzy plugh", "smart": True}).status_code == 200
    assert env.get("/api/search", params={"q": "another odd query", "smart": True}).status_code == 429
    assert env.get("/api/search", params={"q": "another odd query"}).status_code == 200              # plain search always works
    assert env.get("/api/search", params={"q": "dns", "smart": True}).status_code == 200            # strong match needs no AI call


# ------------------------------------------------------------------ admin API
def test_admin_api_is_closed_to_everyone_but_admins(env, monkeypatch):
    owner, other = signup(env, "owner@example.com"), signup(env, "other@example.com")
    monkeypatch.setattr(settings, "admin_user_ids", str(owner["user"]["id"]))
    paths = ["/api/admin/summary", "/api/admin/reports", "/api/admin/users"]
    for p in paths:
        assert env.get(p).status_code == 401                                         # not logged in
        assert env.get(p, headers=bearer(other)).status_code == 403                  # logged in but not an admin
        assert env.get(p, headers=bearer(owner)).status_code == 200
    assert env.post("/api/admin/reports/1/resolve", headers=bearer(other)).status_code == 403
    me = lambda d: env.get("/api/auth/me", headers=bearer(d)).json()["is_admin"]
    assert me(owner) is True and me(other) is False
    assert signup(env, "third@example.com")["user"]["is_admin"] is False


def test_admin_summary_reports_and_users(env, monkeypatch):
    owner, reader = signup(env, "owner@example.com"), signup(env, "reader@example.com")
    monkeypatch.setattr(settings, "admin_user_ids", str(owner["user"]["id"]))
    env.post("/api/me/quiz-results", json={"slug": "dhcp", "score": 3, "total": 5}, headers=bearer(reader))
    env.post("/api/me/drill", json={"correct": True}, headers=bearer(reader))
    env.put("/api/me/bookmarks/osi-model", headers=bearer(reader))
    env.post("/api/concepts/osi-model/reports", json={"message": "member report text"}, headers=bearer(reader))
    env.post("/api/concepts/dns-resolution/reports", json={"message": "guest report text", "section": "animation", "step": 2})
    admin = bearer(owner)

    s = env.get("/api/admin/summary", headers=admin).json()
    assert (s["users"], s["users_last_7_days"], s["open_reports"], s["resolved_reports"]) == (2, 2, 2, 0)
    assert (s["quiz_attempts"], s["drill_answers"], s["bookmarks"], s["lessons"]) == (1, 1, 1, 3)

    reports = env.get("/api/admin/reports", headers=admin).json()
    assert len(reports) == 2
    by_text = {r["message"]: r for r in reports}
    assert by_text["member report text"]["reporter"] == "reader@example.com" and by_text["guest report text"]["reporter"] is None
    assert by_text["guest report text"]["step"] == 2 and by_text["guest report text"]["slug"] == "dns-resolution"

    rid = by_text["member report text"]["id"]
    assert env.post(f"/api/admin/reports/{rid}/resolve", headers=admin).status_code == 204
    assert len(env.get("/api/admin/reports", headers=admin).json()) == 1
    assert [r["id"] for r in env.get("/api/admin/reports", params={"status": "resolved"}, headers=admin).json()] == [rid]
    assert len(env.get("/api/admin/reports", params={"status": "all"}, headers=admin).json()) == 2
    assert env.post(f"/api/admin/reports/{rid}/reopen", headers=admin).status_code == 204
    assert env.get("/api/admin/summary", headers=admin).json()["open_reports"] == 2
    assert env.post("/api/admin/reports/9999/resolve", headers=admin).status_code == 404
    assert env.get("/api/admin/reports", params={"status": "bogus"}, headers=admin).status_code == 422

    users = {u["email"]: u for u in env.get("/api/admin/users", headers=admin).json()}
    assert users["reader@example.com"]["quizzes_taken"] == 1 and users["owner@example.com"]["is_admin"] is True
    assert "password" not in str(users).lower()                                      # no password data is ever returned
