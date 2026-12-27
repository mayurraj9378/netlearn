import os
import time

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import paths, security
from app.config import settings
from app.db import Base, get_db
from app.main import app
from app.models import Bookmark, CompletedLesson, DrillStat, LessonReport, QuizResult, ReportAuthor, User
from app.routers import auth as auth_router
from app.routers import reports
from app.seed import seed

PW = "correct horse battery"
ALL_LESSONS = {
    "osi-model", "tcp-ip-model", "tcp-three-way-handshake", "dns-resolution", "ipv4-addressing", "subnetting-cidr",
    "mac-addresses-and-arp", "ethernet-and-switching", "vlans-and-trunking", "ip-routing-basics", "ospf", "bgp-basics",
    "nat-and-pat", "dhcp", "icmp-ping-traceroute", "tcp-vs-udp", "tcp-flow-and-congestion-control", "http-and-https",
    "tls-handshake", "firewalls-and-acls", "vpn-basics", "wifi-basics", "ipv6-basics",
}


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
    for limiter in (auth_router.register_limit, auth_router.login_limit, auth_router.delete_limit, reports._hits):
        limiter.reset() if hasattr(limiter, "reset") else limiter.clear()
    with TestClient(app) as c:
        yield c, S
    app.dependency_overrides.clear()
    if os.path.exists("test.db"):
        os.remove("test.db")


def signup(c, email="Ada@Example.com", password=PW, name=""):
    r = c.post("/api/auth/register", json={"email": email, "password": password, "name": name})
    assert r.status_code == 201, r.text
    return r.json()


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


# ------------------------------------------------------------------ registration and login
def test_register_returns_token_and_user(env):
    c, _ = env
    data = signup(c)
    assert data["user"]["email"] == "ada@example.com"            # lower-cased
    assert data["user"]["name"] == "ada"                          # default name comes from the email
    assert c.get("/api/auth/me", headers=bearer(data["token"])).json()["email"] == "ada@example.com"


def test_registration_rejects_bad_input(env):
    c, _ = env
    for body in [{"email": "not-an-email", "password": PW}, {"email": "a@b", "password": PW},
                 {"email": "a@example.com", "password": "short"}, {"email": "a@example.com", "password": "x" * 129},
                 {"email": "a@example.com", "password": PW, "name": "n" * 61}]:
        assert c.post("/api/auth/register", json=body).status_code == 422, body


def test_duplicate_email_is_rejected_case_insensitively(env):
    c, _ = env
    signup(c, "ada@example.com")
    assert c.post("/api/auth/register", json={"email": "ADA@example.com", "password": PW}).status_code == 409


def test_passwords_are_stored_hashed_with_unique_salts(env):
    c, S = env
    signup(c, "a@example.com")
    signup(c, "b@example.com")
    with S() as db:
        hashes = [u.password_hash for u in db.scalars(select(User))]
    assert all(h.startswith("scrypt$") and PW not in h for h in hashes)
    assert hashes[0] != hashes[1]


def test_login_success_and_generic_failures(env):
    c, _ = env
    signup(c, "ada@example.com")
    ok = c.post("/api/auth/login", json={"email": "ADA@example.com", "password": PW})
    assert ok.status_code == 200 and ok.json()["token"]
    wrong = c.post("/api/auth/login", json={"email": "ada@example.com", "password": "wrong password"})
    unknown = c.post("/api/auth/login", json={"email": "nobody@example.com", "password": PW})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()                         # does not reveal which emails exist


def test_login_is_rate_limited_and_resets_after_success(env):
    c, _ = env
    signup(c, "ada@example.com")
    for _ in range(8):
        assert c.post("/api/auth/login", json={"email": "ada@example.com", "password": "nope nope"}).status_code == 401
    assert c.post("/api/auth/login", json={"email": "ada@example.com", "password": PW}).status_code == 429
    auth_router.login_limit.reset()
    for _ in range(5):
        c.post("/api/auth/login", json={"email": "ada@example.com", "password": "nope nope"})
    assert c.post("/api/auth/login", json={"email": "ada@example.com", "password": PW}).status_code == 200
    for _ in range(8):   # success cleared the counter, so another 8 tries are allowed
        assert c.post("/api/auth/login", json={"email": "ada@example.com", "password": "nope nope"}).status_code == 401


def test_registration_is_rate_limited(env):
    c, _ = env
    for i in range(10):
        signup(c, f"user{i}@example.com")
    assert c.post("/api/auth/register", json={"email": "one-more@example.com", "password": PW}).status_code == 429


# ------------------------------------------------------------------ tokens
def test_protected_routes_need_a_valid_token(env):
    c, _ = env
    r = c.get("/api/auth/me")
    assert r.status_code == 401 and r.headers["www-authenticate"] == "Bearer"
    for h in ({"Authorization": "Bearer garbage"}, {"Authorization": "Basic abc"}, {"Authorization": "Bearer"}, {"Authorization": ""}):
        assert c.get("/api/auth/me", headers=h).status_code == 401, h
    for path in ("/api/me/progress",):
        assert c.get(path).status_code == 401


def forged(payload, key=None, alg="HS256"):
    return jwt.encode(payload, key or security.secret_key(), algorithm=alg)


def test_token_attacks_are_rejected(env):
    c, S = env
    user = signup(c)["user"]
    now = int(time.time())
    good = {"sub": str(user["id"]), "iat": now, "exp": now + 600}
    assert c.get("/api/auth/me", headers=bearer(forged(good))).status_code == 200
    expired = forged({**good, "exp": now - 10})
    other_key = forged(good, key="a-different-secret-key-of-32-bytes!!")
    none_alg = jwt.encode(good, key="", algorithm="none")
    no_exp = forged({"sub": str(user["id"])})
    other_user = forged({**good, "sub": "999"})
    not_a_number = forged({**good, "sub": "abc"})
    tampered = forged(good)[:-3] + ("AAA" if not forged(good).endswith("AAA") else "BBB")
    for name, tok in [("expired", expired), ("other key", other_key), ("alg none", none_alg), ("no exp", no_exp),
                      ("unknown user", other_user), ("bad sub", not_a_number), ("tampered", tampered)]:
        assert c.get("/api/auth/me", headers=bearer(tok)).status_code == 401, name


def test_secret_key_is_generated_once_and_reused(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "secret_key", "")
    monkeypatch.setattr(security, "_SECRET_FILE", tmp_path / ".secret_key")
    monkeypatch.setattr(security, "_secret_cache", None)
    first = security.secret_key()
    assert len(first) >= 40 and (tmp_path / ".secret_key").read_text().strip() == first
    monkeypatch.setattr(security, "_secret_cache", None)          # simulate a restart
    assert security.secret_key() == first
    monkeypatch.setattr(settings, "secret_key", "from-env")
    assert security.secret_key() == "from-env"                    # .env always wins


# ------------------------------------------------------------------ progress, bookmarks, completed
def test_quiz_results_keep_best_and_count_attempts(env):
    c, _ = env
    h = bearer(signup(c)["token"])
    assert c.post("/api/me/quiz-results", json={"slug": "dhcp", "score": 3, "total": 5}, headers=h).status_code == 200
    r = c.post("/api/me/quiz-results", json={"slug": "dhcp", "score": 1, "total": 5}, headers=h).json()
    q = r["quizzes"]["dhcp"]
    assert (q["best"], q["last"], q["total"], q["attempts"]) == (3, 1, 5, 2)
    assert c.post("/api/me/quiz-results", json={"slug": "mixed", "score": 7, "total": 10}, headers=h).status_code == 200
    for bad in ({"slug": "nope", "score": 1, "total": 5}, {"slug": "dhcp", "score": 6, "total": 5}, {"slug": "dhcp", "score": -1, "total": 5},
                {"slug": "dhcp", "score": 1, "total": 0}, {"slug": "dhcp", "score": 1, "total": 31}):
        assert c.post("/api/me/quiz-results", json=bad, headers=h).status_code == 422, bad


def test_drill_streaks(env):
    c, _ = env
    h = bearer(signup(c)["token"])
    for ok in (True, True, True, False, True):
        r = c.post("/api/me/drill", json={"correct": ok}, headers=h).json()
    assert r["drill"] == {"attempts": 5, "correct": 4, "streak": 1, "bestStreak": 3}


def test_import_only_into_an_empty_account(env):
    c, _ = env
    h = bearer(signup(c)["token"])
    local = {"drill": {"attempts": 12, "correct": 9, "streak": 2, "bestStreak": 5},
             "quizzes": {"dhcp": {"best": 4, "last": 3, "total": 5, "attempts": 2}, "bogus": {"best": 1, "last": 1, "total": 5, "attempts": 1},
                         "ospf": {"best": 5, "last": 5, "total": 3, "attempts": 1}}}   # best > total: skipped
    r = c.post("/api/me/import", json=local, headers=h).json()
    assert r["drill"] == {"attempts": 12, "correct": 9, "streak": 2, "bestStreak": 5}
    assert set(r["quizzes"]) == {"dhcp"}
    again = {"drill": {"attempts": 99, "correct": 99, "streak": 99, "bestStreak": 99}, "quizzes": {}}
    assert c.post("/api/me/import", json=again, headers=h).json()["drill"]["attempts"] == 12      # not overwritten
    h2 = bearer(signup(c, "b@example.com")["token"])
    cheat = {"drill": {"attempts": 5, "correct": 50, "streak": 0, "bestStreak": 0}, "quizzes": {}}
    assert c.post("/api/me/import", json=cheat, headers=h2).json()["drill"]["attempts"] == 0     # impossible numbers ignored


def test_bookmarks_and_completed_lessons(env):
    c, _ = env
    h = bearer(signup(c)["token"])
    for kind in ("bookmarks", "completed"):
        assert c.put(f"/api/me/{kind}/osi-model", headers=h).status_code == 204
        assert c.put(f"/api/me/{kind}/osi-model", headers=h).status_code == 204          # safe to repeat
        assert c.put(f"/api/me/{kind}/nope", headers=h).status_code == 404
    p = c.get("/api/me/progress", headers=h).json()
    assert p["bookmarks"] == ["osi-model"] and p["completed"] == ["osi-model"]
    assert c.delete("/api/me/bookmarks/osi-model", headers=h).status_code == 204
    assert c.delete("/api/me/completed/osi-model", headers=h).status_code == 204
    p = c.get("/api/me/progress", headers=h).json()
    assert p["bookmarks"] == [] and p["completed"] == []


def test_users_cannot_see_each_others_progress(env):
    c, _ = env
    a = bearer(signup(c, "a@example.com")["token"])
    b = bearer(signup(c, "b@example.com")["token"])
    c.post("/api/me/quiz-results", json={"slug": "dhcp", "score": 5, "total": 5}, headers=a)
    c.put("/api/me/bookmarks/osi-model", headers=a)
    pb = c.get("/api/me/progress", headers=b).json()
    assert pb["quizzes"] == {} and pb["bookmarks"] == [] and pb["drill"]["attempts"] == 0


def test_reset_keeps_bookmarks(env):
    c, _ = env
    h = bearer(signup(c)["token"])
    c.post("/api/me/quiz-results", json={"slug": "dhcp", "score": 5, "total": 5}, headers=h)
    c.post("/api/me/drill", json={"correct": True}, headers=h)
    c.put("/api/me/bookmarks/osi-model", headers=h)
    assert c.delete("/api/me/progress", headers=h).status_code == 204
    p = c.get("/api/me/progress", headers=h).json()
    assert p["quizzes"] == {} and p["drill"]["attempts"] == 0 and p["bookmarks"] == ["osi-model"]


# ------------------------------------------------------------------ reports and account deletion
def test_reports_are_linked_to_logged_in_users_only(env):
    c, S = env
    h = bearer(signup(c)["token"])
    assert c.post("/api/concepts/osi-model/reports", json={"message": "guest report here"}).status_code == 201
    assert c.post("/api/concepts/osi-model/reports", json={"message": "member report here"}, headers=h).status_code == 201
    assert c.post("/api/concepts/osi-model/reports", json={"message": "bad token report"}, headers=bearer("junk")).status_code == 201
    with S() as db:
        linked = {r.report_id for r in db.scalars(select(ReportAuthor))}
        by_text = {r.message: r.id for r in db.scalars(select(LessonReport))}
    assert linked == {by_text["member report here"]}


def test_delete_account_removes_everything_but_keeps_reports(env):
    c, S = env
    data = signup(c)
    h = bearer(data["token"])
    c.post("/api/me/quiz-results", json={"slug": "dhcp", "score": 5, "total": 5}, headers=h)
    c.post("/api/me/drill", json={"correct": True}, headers=h)
    c.put("/api/me/bookmarks/osi-model", headers=h)
    c.put("/api/me/completed/osi-model", headers=h)
    c.post("/api/concepts/osi-model/reports", json={"message": "a report to keep"}, headers=h)
    assert c.post("/api/auth/delete-account", json={"password": "wrong password"}, headers=h).status_code == 403
    assert c.get("/api/auth/me", headers=h).status_code == 200            # a wrong password does not end the login
    assert c.post("/api/auth/delete-account", json={"password": PW}, headers=h).status_code == 204
    with S() as db:
        for model in (User, QuizResult, DrillStat, Bookmark, CompletedLesson, ReportAuthor):
            assert db.scalar(select(model)) is None, model.__name__
        assert db.scalar(select(LessonReport)).message == "a report to keep"
    assert c.get("/api/auth/me", headers=h).status_code == 401                       # old token no longer works
    assert c.post("/api/auth/login", json={"email": "ada@example.com", "password": PW}).status_code == 401


# ------------------------------------------------------------------ learning paths
def test_paths_file_is_valid_and_uses_real_lessons():
    data = paths.load()
    assert len(data) >= 5 and paths.validate(data, ALL_LESSONS) == []
    assert paths.validate([{"id": "x", "title": "t", "description": "d", "level": "easy", "lessons": ["a", "a"]}], {"a"})   # three problems


def test_paths_api_lists_only_published_lessons(env):
    c, _ = env
    r = c.get("/api/paths").json()
    assert r and all(p["lessons"] for p in r)
    assert {l["slug"] for p in r for l in p["lessons"]} <= {"osi-model", "tcp-three-way-handshake", "dns-resolution"}   # only 3 are published here
    assert any(p["id"] == "web" and [l["slug"] for l in p["lessons"]] == ["dns-resolution", "tcp-three-way-handshake"] for p in r)
