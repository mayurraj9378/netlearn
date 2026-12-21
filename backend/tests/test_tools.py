import json

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import tools
from app.db import Base
from app.seed import seed


@pytest.fixture()
def ctx():
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    with sessionmaker(bind=eng, expire_on_commit=False)() as db:
        seed(db)
        yield tools.ToolContext(db=db)


def test_subnet_calculator_known_answers():
    r = tools.subnet_calculator("192.168.10.77", 26)
    assert (r["network_address"], r["broadcast_address"], r["subnet_mask"], r["wildcard_mask"]) == (
        "192.168.10.64", "192.168.10.127", "255.255.255.192", "0.0.0.63")
    assert (r["first_usable_host"], r["last_usable_host"], r["usable_hosts"], r["total_addresses"]) == ("192.168.10.65", "192.168.10.126", 62, 64)
    assert r["address_type"] == "Private (RFC 1918)"
    assert r["mask_binary"] == "11111111.11111111.11111111.11000000"


def test_subnet_calculator_edge_prefixes():
    p = tools.subnet_calculator("10.0.0.5", 30)
    assert (p["first_usable_host"], p["last_usable_host"], p["usable_hosts"]) == ("10.0.0.5", "10.0.0.6", 2)
    l = tools.subnet_calculator("10.0.0.5", 31)
    assert (l["first_usable_host"], l["last_usable_host"], l["usable_hosts"]) == ("10.0.0.4", "10.0.0.5", 2)
    h = tools.subnet_calculator("10.0.0.5", 32)
    assert (h["first_usable_host"], h["last_usable_host"], h["usable_hosts"], h["total_addresses"]) == ("10.0.0.5", "10.0.0.5", 1, 1)
    assert tools.subnet_calculator("1.2.3.4", 0)["total_addresses"] == 4294967296
    assert tools.subnet_calculator("8.8.8.8", "/24")["network_address"] == "8.8.8.0"   # "/24" is accepted too


def test_split_network():
    r = tools.split_network("192.168.10.0/24", 26)
    assert r["number_of_subnets"] == 4
    assert [s["network"] for s in r["subnets"]] == ["192.168.10.0/26", "192.168.10.64/26", "192.168.10.128/26", "192.168.10.192/26"]
    assert all(s["usable_hosts"] == 62 for s in r["subnets"])
    big = tools.split_network("10.0.0.0/8", 24, limit=5)
    assert big["number_of_subnets"] == 65536 and big["shown"] == 5
    with pytest.raises(ValueError):
        tools.split_network("10.0.0.0/24", 24)


def test_same_subnet_and_mask_convert():
    assert tools.same_subnet("192.168.1.130", "192.168.1.200", 25)["same_subnet"] is True
    assert tools.same_subnet("192.168.1.100", "192.168.1.200", 25)["same_subnet"] is False
    assert tools.mask_convert("/26") == {**tools.mask_convert("255.255.255.192"), }
    assert tools.mask_convert("26")["subnet_mask"] == "255.255.255.192"
    assert tools.mask_convert("255.255.240.0")["prefix"] == 20
    with pytest.raises(ValueError):
        tools.mask_convert("255.0.255.0")   # not a valid mask


def test_run_tool_never_raises_and_traces(ctx):
    bad_inputs = [
        ("subnet_calculator", '{"ip": "999.1.1.1", "prefix": 24}'),
        ("subnet_calculator", '{"ip": "10.0.0.1", "prefix": 40}'),
        ("subnet_calculator", '{"ip": "10.0.0.1"}'),                  # missing argument
        ("subnet_calculator", "not json"),
        ("subnet_calculator", "[1, 2]"),                               # not an object
        ("nope", "{}"),                                                # unknown tool
        ("same_subnet", {"ip1": "a", "ip2": "b", "prefix": 8}),
    ]
    for name, args in bad_inputs:
        assert "error" in tools.run_tool(ctx, name, args), (name, args)
    assert all(t["ok"] is False for t in ctx.trace) and len(ctx.trace) == len(bad_inputs)
    ok = tools.run_tool(ctx, "subnet_calculator", '{"ip": "10.1.2.3", "prefix": 8}')
    assert ok["network_address"] == "10.0.0.0" and ctx.trace[-1] == {"name": "subnet_calculator", "summary": "ip=10.1.2.3, prefix=8", "ok": True}


def test_lesson_and_quiz_tools(ctx):
    r = tools.run_tool(ctx, "search_lessons", {"query": "dns lookup"})
    assert r["results"][0]["slug"] == "dns-resolution" and "dns-resolution" in ctx.lessons
    g = tools.run_tool(ctx, "get_lesson", {"slug": "osi-model"})
    assert g["title"] == "OSI Model" and len(g["theory"]) <= tools.MAX_LESSON_CHARS
    assert "error" in tools.run_tool(ctx, "get_lesson", {"slug": "nope"})
    q = tools.run_tool(ctx, "make_quiz", {"slug": "dhcp", "n": 2})
    assert q["questions_shown_to_learner"] == 2 and len(ctx.quiz) == 2
    # the model is told the question texts only: no options, no answers, no explanations
    assert not ({"options", "answer", "explanation"} & set(q))
    shown = json.dumps(q)
    for item in ctx.quiz:
        assert item["options"][item["answer"]] not in shown
    assert "error" in tools.run_tool(ctx, "make_quiz", {"slug": "nope"})
    mixed = tools.run_tool(ctx, "make_quiz", {"n": 99})                                       # clamped to 5
    assert mixed["questions_shown_to_learner"] == 5


def test_tool_schemas_match_handlers():
    names = {t["function"]["name"] for t in tools.TOOLS}
    assert names == {"subnet_calculator", "split_network", "same_subnet", "mask_convert", "search_lessons", "get_lesson", "make_quiz"}
    for t in tools.TOOLS:
        params = t["function"]["parameters"]
        assert params["type"] == "object" and set(params["required"]) <= set(params["properties"])
