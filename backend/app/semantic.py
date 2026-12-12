"""AI fallback for vague searches ('how do computers find websites'). Costs one LLM call, then cached."""
import json
import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import llm
from .models import Concept

_cache: dict[str, list[str]] = {}
_SYSTEM = (
    "You route a learner's search to lessons in a networking course. Reply with ONLY a JSON array "
    "of up to 3 lesson slugs from the catalog, most relevant first. Reply [] if nothing fits. No prose."
)


def _parse(text: str) -> list[str]:
    m = re.search(r"\[.*?\]", text, flags=re.S)
    if not m:
        return []
    try:
        data = json.loads(m.group(0))
    except ValueError:
        return []
    return [s for s in data if isinstance(s, str)]


def ai_match(db: Session, query: str, limit: int = 3) -> list[Concept]:
    concepts = db.scalars(select(Concept)).all()
    by_slug = {c.slug: c for c in concepts}
    key = query.strip().lower()
    if key not in _cache:
        catalog = "\n".join(f"{c.slug}: {c.title} - {c.summary}" for c in concepts)
        messages = [
            {"role": "system", "content": _SYSTEM},
            {"role": "user", "content": f"CATALOG:\n{catalog}\n\nSEARCH: {query}"},
        ]
        try:
            text, _ = llm.chat(messages, max_tokens=1500, temperature=0)
        except llm.LLMUnavailable:
            return []  # never cache failures
        if len(_cache) > 200:
            _cache.clear()
        _cache[key] = _parse(text)
    return [by_slug[s] for s in _cache[key] if s in by_slug][:limit]
