import json

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from app.content import generator, store
from app.content.schema import LessonBody
from app.db import Base
from app.models import Concept

GOOD = {
    "summary": "ARP maps an IPv4 address to a MAC address on a local network segment.",
    "theory": "ARP lets a host find the MAC address that belongs to an IP on the same LAN. " * 6,
    "example": "Host 192.168.1.10 asks: who has 192.168.1.1? Router replies with its MAC address.",
    "diagram": "sequenceDiagram\n  participant H as Host\n  participant R as Router\n  H->>R: ARP who has 192.168.1.1\n  R->>H: ARP reply MAC",
}
TOPIC = {"slug": "arp-test", "title": "ARP", "category": "Data Link", "level": "beginner", "focus": "x"}


def test_extract_json_handles_fences_and_noise():
    raw = "Sure!\n```json\n" + json.dumps(GOOD) + "\n```\nHope it helps"
    assert generator.extract_json(raw)["summary"].startswith("ARP")


def test_schema_rejects_bad_diagram_and_short_theory():
    with pytest.raises(ValueError):
        LessonBody(**{**GOOD, "diagram": "not mermaid\nline"})
    with pytest.raises(ValueError):
        LessonBody(**{**GOOD, "theory": "too short"})


def test_schema_strips_fences_in_diagram():
    b = LessonBody(**{**GOOD, "diagram": "```mermaid\n" + GOOD["diagram"] + "\n```"})
    assert b.diagram.startswith("sequenceDiagram")


def test_generate_retries_then_succeeds():
    calls = []

    def fake_chat(messages, **kw):
        calls.append(messages[-1]["content"])
        if len(calls) == 1:
            return "I cannot do JSON", "fake/m"
        return json.dumps(GOOD), "fake/m"

    lesson = generator.generate_lesson(TOPIC, chat=fake_chat)
    assert len(calls) == 2 and "rejected" in calls[1]
    assert lesson["slug"] == "arp-test" and lesson["meta"]["status"] == "draft"


def test_generate_gives_up_after_attempts():
    with pytest.raises(RuntimeError):
        generator.generate_lesson(TOPIC, chat=lambda m, **kw: ("nope", "x"), attempts=2)


def test_review_flow_and_publish(tmp_path, monkeypatch):
    monkeypatch.setattr(store, "DRAFTS", tmp_path / "drafts")
    monkeypatch.setattr(store, "APPROVED", tmp_path / "approved")
    lesson = generator.generate_lesson(TOPIC, chat=lambda m, **kw: (json.dumps(GOOD), "fake/m"))
    store.save(store.DRAFTS, lesson)
    assert store.slugs(store.DRAFTS) == ["arp-test"]

    store.approve("arp-test")
    assert store.slugs(store.DRAFTS) == [] and store.slugs(store.APPROVED) == ["arp-test"]

    eng = create_engine("sqlite://")
    Base.metadata.create_all(eng)
    S = sessionmaker(bind=eng, expire_on_commit=False)
    with S() as db:
        assert store.publish(db) == (1, 0)
        assert store.publish(db) == (0, 1)  # idempotent upsert
        assert db.scalar(select(Concept).where(Concept.slug == "arp-test")).title == "ARP"


def test_topics_file_is_valid():
    topics = store.load_topics()
    assert len(topics) >= 20
    assert len({t["slug"] for t in topics}) == len(topics)
    for t in topics:
        assert {"slug", "title", "category", "level", "focus"} <= t.keys()
