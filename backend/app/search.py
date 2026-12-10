import re

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .models import Concept

_WORD = re.compile(r"[a-z0-9]+")
_STOP = {"the", "a", "an", "is", "are", "what", "how", "does", "do", "of", "in", "to", "and", "why", "explain", "me"}


def _terms(q: str) -> list[str]:
    return [t for t in _WORD.findall(q.lower()) if t not in _STOP and len(t) > 1]


def search_concepts(db: Session, q: str, limit: int = 10) -> list[Concept]:
    """Simple ranked keyword search. M3 replaces this with full-text + semantic search."""
    terms = _terms(q)
    if not terms:
        return []
    conds = []
    for t in terms:
        like = f"%{t}%"
        conds += [Concept.title.ilike(like), Concept.summary.ilike(like),
                  Concept.theory.ilike(like), Concept.slug.ilike(like)]
    rows = db.scalars(select(Concept).where(or_(*conds))).all()

    def score(c: Concept) -> int:
        s = 0
        for t in terms:
            s += 5 * (t in c.title.lower()) + 4 * (t in c.slug) + 3 * (t in c.summary.lower()) + (t in c.theory.lower())
        return s

    ranked = sorted(rows, key=score, reverse=True)
    return [c for c in ranked if score(c) > 0][:limit]
