import os
import random

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import quiz
from app.db import Base, get_db
from app.main import app
from app.seed import seed

ALL_LESSONS = {
    "osi-model", "tcp-ip-model", "tcp-three-way-handshake", "dns-resolution", "ipv4-addressing", "subnetting-cidr",
    "mac-addresses-and-arp", "ethernet-and-switching", "vlans-and-trunking", "ip-routing-basics", "ospf", "bgp-basics",
    "nat-and-pat", "dhcp", "icmp-ping-traceroute", "tcp-vs-udp", "tcp-flow-and-congestion-control", "http-and-https",
    "tls-handshake", "firewalls-and-acls", "vpn-basics", "wifi-basics", "ipv6-basics",
}


def test_bank_is_valid_and_covers_every_lesson():
    data = quiz.load()
    assert quiz.validate(data) == []
    assert set(data) == ALL_LESSONS
    assert all(len(items) >= 3 for items in data.values())


def test_validate_catches_mistakes():
    good = {"q": "What is two plus two here?", "correct": "4", "wrong": ["3", "5", "6"], "explain": "Basic arithmetic, nothing more."}
    assert quiz.validate({"x": [good]}) == []
    assert quiz.validate({"x": [{**good, "wrong": ["3", "5"]}]})                 # only 2 wrong answers
    assert quiz.validate({"x": [{**good, "wrong": ["4", "5", "6"]}]})            # correct repeated as a wrong answer
    assert quiz.validate({"x": [{**good, "explain": "short"}]})                  # explanation too short
    assert quiz.validate({"x": [good, good]})                                    # duplicate question
    assert quiz.validate({"x": []})                                              # empty lesson


def test_options_are_shuffled_but_answer_index_is_right():
    positions = set()
    for seed_value in range(40):
        for q in quiz.sample("subnetting-cidr", 4, random.Random(seed_value)):
            assert len(q["options"]) == 4 and len(set(q["options"])) == 4
            assert 0 <= q["answer"] < 4
            source = next(i for i in quiz.load()["subnetting-cidr"] if i["q"] == q["question"])
            assert q["options"][q["answer"]] == source["correct"]
            positions.add(q["answer"])
    assert positions == {0, 1, 2, 3}  # the right answer lands in every position


def test_sample_and_mixed():
    assert quiz.sample("nope", 3) is None
    assert len(quiz.sample("dhcp", 2)) == 2
    assert len(quiz.sample("dhcp", 99)) == 3               # capped at what exists
    m = quiz.mixed(30, random.Random(1))
    assert len(m) == 30 and len({q["id"] for q in m}) == 30
    assert len({q["slug"] for q in m}) > 10


@pytest.fixture(scope="module")
def client():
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


def test_api_lesson_quiz(client):
    r = client.get("/api/concepts/osi-model/quiz", params={"n": 3})
    assert r.status_code == 200
    qs = r.json()
    assert len(qs) == 3 and all(len(q["options"]) == 4 for q in qs)
    assert client.get("/api/concepts/nope/quiz").status_code == 404
    assert client.get("/api/concepts/osi-model/quiz", params={"n": 0}).status_code == 422
    assert client.get("/api/concepts/osi-model/quiz", params={"n": 99}).status_code == 422


def test_api_mixed_and_index(client):
    assert len(client.get("/api/quiz/mixed", params={"n": 10}).json()) == 10
    idx = client.get("/api/quizzes").json()
    assert {i["slug"] for i in idx} == {"osi-model", "tcp-three-way-handshake", "dns-resolution"}  # only published lessons
    assert all(i["count"] == 3 and i["title"] for i in idx)
