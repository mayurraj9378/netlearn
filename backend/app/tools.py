"""Tools the AI tutor can call. All of them are deterministic and local: no internet, no side effects.

Every tool returns a plain dict. Problems are returned as {"error": "..."} so the model can read them and recover.
"""
import ipaddress
import json
from dataclasses import dataclass, field
from itertools import islice

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import quiz as quizbank
from .models import Concept
from .search import search_concepts

MAX_LESSON_CHARS = 1800
MAX_EXAMPLE_CHARS = 800


# ---------------------------------------------------------------- helpers
def _net(value: str) -> ipaddress.IPv4Network:
    return ipaddress.IPv4Network(str(value).strip(), strict=False)


def _prefix(value) -> int:
    p = int(str(value).strip().lstrip("/"))
    if not 0 <= p <= 32:
        raise ValueError("prefix must be between 0 and 32")
    return p


_TYPE_RANGES = [
    ("Loopback (127.0.0.0/8)", ["127.0.0.0/8"]),
    ("Private (RFC 1918)", ["10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"]),
    ("Link-local (169.254.0.0/16)", ["169.254.0.0/16"]),
    ("Shared address space (CGNAT)", ["100.64.0.0/10"]),
    ("Documentation (examples only)", ["192.0.2.0/24", "198.51.100.0/24", "203.0.113.0/24"]),
    ("Multicast", ["224.0.0.0/4"]),
]


def address_type(addr: ipaddress.IPv4Address) -> str:
    for label, nets in _TYPE_RANGES:
        if any(addr in ipaddress.IPv4Network(n) for n in nets):
            return label
    if addr == ipaddress.IPv4Address("255.255.255.255"):
        return "Limited broadcast"
    return "Public (routable on the internet)"


def _binary(addr: ipaddress.IPv4Address) -> str:
    b = f"{int(addr):032b}"
    return ".".join(b[i : i + 8] for i in range(0, 32, 8))


def _usable(net: ipaddress.IPv4Network) -> tuple[ipaddress.IPv4Address, ipaddress.IPv4Address, int]:
    p, first, last = net.prefixlen, net.network_address, net.broadcast_address
    if p <= 30:
        return first + 1, last - 1, net.num_addresses - 2
    if p == 31:                       # point-to-point link, RFC 3021
        return first, last, 2
    return first, first, 1            # /32 single host


# ---------------------------------------------------------------- the tools
def subnet_calculator(ip: str, prefix) -> dict:
    p = _prefix(prefix)
    addr = ipaddress.IPv4Address(str(ip).strip())
    net = ipaddress.IPv4Network(f"{addr}/{p}", strict=False)
    first, last, usable = _usable(net)
    return {
        "address": str(addr), "prefix": p, "address_type": address_type(addr),
        "subnet_mask": str(net.netmask), "wildcard_mask": str(net.hostmask),
        "network_address": str(net.network_address), "broadcast_address": str(net.broadcast_address),
        "first_usable_host": str(first), "last_usable_host": str(last),
        "total_addresses": net.num_addresses, "usable_hosts": usable,
        "address_binary": _binary(addr), "mask_binary": _binary(net.netmask),
    }


def split_network(network: str, new_prefix, limit=16) -> dict:
    net = _net(network)
    new_p = _prefix(new_prefix)
    if new_p <= net.prefixlen:
        raise ValueError(f"new_prefix must be longer than /{net.prefixlen}")
    limit = max(1, min(int(limit), 32))
    subs = list(islice(net.subnets(new_prefix=new_p), limit))
    total = 2 ** (new_p - net.prefixlen)
    rows = []
    for s in subs:
        first, last, usable = _usable(s)
        rows.append({"network": str(s), "first_usable": str(first), "last_usable": str(last),
                     "broadcast": str(s.broadcast_address), "usable_hosts": usable})
    return {"original": str(net), "new_prefix": new_p, "number_of_subnets": total, "shown": len(rows), "subnets": rows}


def same_subnet(ip1: str, ip2: str, prefix) -> dict:
    p = _prefix(prefix)
    n1 = ipaddress.IPv4Network(f"{ip1.strip()}/{p}", strict=False)
    n2 = ipaddress.IPv4Network(f"{ip2.strip()}/{p}", strict=False)
    return {"prefix": p, "network_of_first": str(n1), "network_of_second": str(n2), "same_subnet": n1 == n2}


def mask_convert(value: str) -> dict:
    v = str(value).strip()
    net = ipaddress.IPv4Network(f"0.0.0.0/{v.lstrip('/')}")
    return {"prefix": net.prefixlen, "subnet_mask": str(net.netmask), "wildcard_mask": str(net.hostmask),
            "mask_binary": _binary(net.netmask)}


# ---- tools that use the lesson database and the quiz bank
@dataclass
class ToolContext:
    """Collects what the app should show besides the text answer."""
    db: Session
    trace: list[dict] = field(default_factory=list)
    quiz: list[dict] | None = None
    lessons: dict[str, Concept] = field(default_factory=dict)


def search_lessons(ctx: ToolContext, query: str, limit=3) -> dict:
    found = search_concepts(ctx.db, str(query), limit=max(1, min(int(limit), 5)))
    for c in found:
        ctx.lessons[c.slug] = c
    return {"results": [{"slug": c.slug, "title": c.title, "category": c.category, "level": c.level, "summary": c.summary} for c in found]}


def get_lesson(ctx: ToolContext, slug: str) -> dict:
    c = ctx.db.scalar(select(Concept).where(Concept.slug == str(slug).strip()))
    if not c:
        return {"error": f"no lesson with slug '{slug}'. Use search_lessons to find the right slug."}
    ctx.lessons[c.slug] = c
    return {"slug": c.slug, "title": c.title, "summary": c.summary,
            "theory": c.theory[:MAX_LESSON_CHARS], "example": (c.example or "")[:MAX_EXAMPLE_CHARS]}


def make_quiz(ctx: ToolContext, slug=None, n=3) -> dict:
    n = max(1, min(int(n), 5))
    if slug:
        questions = quizbank.sample(str(slug).strip(), n)
        if questions is None:
            return {"error": f"no quiz for '{slug}'. Quizzes exist for: {', '.join(sorted(quizbank.counts()))}"}
    else:
        questions = quizbank.mixed(n)
    ctx.quiz = questions
    return {
        "questions_shown_to_learner": len(questions),
        "topics": sorted({q["slug"] for q in questions}),
        "questions": [q["question"] for q in questions],
        "note": "The quiz appears as interactive cards under your message and is marked automatically. "
                "Introduce it in one short sentence. Do not write out the questions or reveal any answers.",
    }


# ---------------------------------------------------------------- schemas shown to the model
def _fn(name: str, description: str, properties: dict, required: list[str]) -> dict:
    return {"type": "function", "function": {"name": name, "description": description,
            "parameters": {"type": "object", "properties": properties, "required": required}}}


TOOLS = [
    _fn("subnet_calculator",
        "Exact IPv4 subnet maths for one address and prefix length: network, broadcast, mask, wildcard, first and last usable host, "
        "usable host count and binary. ALWAYS use this instead of calculating subnets yourself.",
        {"ip": {"type": "string", "description": "IPv4 address, e.g. 192.168.10.77"},
         "prefix": {"type": "integer", "description": "prefix length 0-32, e.g. 26"}}, ["ip", "prefix"]),
    _fn("split_network",
        "Split a network into equal smaller subnets (subnetting). Returns each subnet's range and usable hosts.",
        {"network": {"type": "string", "description": "network in CIDR form, e.g. 192.168.10.0/24"},
         "new_prefix": {"type": "integer", "description": "prefix of the smaller subnets, e.g. 26"},
         "limit": {"type": "integer", "description": "max subnets to list (default 16)"}}, ["network", "new_prefix"]),
    _fn("same_subnet", "Check whether two IPv4 addresses are in the same subnet for a given prefix length.",
        {"ip1": {"type": "string"}, "ip2": {"type": "string"}, "prefix": {"type": "integer"}}, ["ip1", "ip2", "prefix"]),
    _fn("mask_convert", "Convert between a prefix length (/26 or 26) and a dotted subnet mask (255.255.255.192).",
        {"value": {"type": "string", "description": "prefix like /26 or mask like 255.255.255.192"}}, ["value"]),
    _fn("search_lessons", "Find lessons in this course about a topic. Use it to point the learner to the right lesson.",
        {"query": {"type": "string"}}, ["query"]),
    _fn("get_lesson", "Read one lesson's text by its slug, when you need its exact content.",
        {"slug": {"type": "string", "description": "lesson slug, e.g. dns-resolution"}}, ["slug"]),
    _fn("make_quiz",
        "Give the learner a short interactive multiple-choice quiz. Use it when they ask to be quizzed, tested or to practise.",
        {"slug": {"type": "string", "description": "lesson slug for a topic quiz; leave out for a mixed quiz"},
         "n": {"type": "integer", "description": "number of questions, 1-5 (default 3)"}}, []),
]


# ---------------------------------------------------------------- dispatcher
def _short_args(args: dict) -> str:
    text = ", ".join(f"{k}={v}" for k, v in args.items())
    return text if len(text) <= 70 else text[:67] + "..."


def run_tool(ctx: ToolContext, name: str, raw_arguments) -> dict:
    """Run one tool call safely. Never raises: errors become {"error": ...} for the model to read."""
    try:
        args = json.loads(raw_arguments) if isinstance(raw_arguments, str) else dict(raw_arguments or {})
        if not isinstance(args, dict):
            raise ValueError("arguments must be a JSON object")
    except (ValueError, TypeError) as e:
        ctx.trace.append({"name": name, "summary": "bad arguments", "ok": False})
        return {"error": f"could not read the arguments: {e}"}

    handlers = {
        "subnet_calculator": lambda a: subnet_calculator(a["ip"], a["prefix"]),
        "split_network": lambda a: split_network(a["network"], a["new_prefix"], a.get("limit", 16)),
        "same_subnet": lambda a: same_subnet(a["ip1"], a["ip2"], a["prefix"]),
        "mask_convert": lambda a: mask_convert(a["value"]),
        "search_lessons": lambda a: search_lessons(ctx, a["query"], a.get("limit", 3)),
        "get_lesson": lambda a: get_lesson(ctx, a["slug"]),
        "make_quiz": lambda a: make_quiz(ctx, a.get("slug"), a.get("n", 3)),
    }
    if name not in handlers:
        ctx.trace.append({"name": name, "summary": "unknown tool", "ok": False})
        return {"error": f"unknown tool '{name}'. Available: {', '.join(handlers)}"}
    try:
        result = handlers[name](args)
    except KeyError as e:
        result = {"error": f"missing argument {e}"}
    except (ValueError, TypeError, ipaddress.AddressValueError, ipaddress.NetmaskValueError) as e:
        result = {"error": str(e)}
    ctx.trace.append({"name": name, "summary": _short_args(args), "ok": "error" not in result})
    return result
