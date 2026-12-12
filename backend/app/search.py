"""Hybrid keyword search: weighted fields, synonyms (aliases), typo tolerance, prefix/stem matching.

Good for hundreds of lessons. M8 can move this to Postgres full-text / pgvector if the library grows.
"""
import difflib
import math
import re
from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.orm import Session

from .aliases import ALIASES
from .models import Concept

_WORD = re.compile(r"[a-z0-9]+")
_STOP = {
    "the", "a", "an", "is", "are", "was", "be", "what", "how", "does", "do", "did", "of", "in", "to", "and",
    "or", "why", "explain", "me", "my", "can", "i", "it", "this", "that", "with", "for", "on", "work",
    "works", "about", "tell", "show", "please", "between", "vs",
}
WEIGHTS = {"title": 5.0, "slug": 4.0, "alias": 4.0, "summary": 3.0, "theory": 1.0, "example": 0.5}
STRONG_FIELDS = {"title", "slug", "alias"}
PHRASE_BONUS = 8.0


def _stem(t: str) -> str:
    if len(t) > 6 and t.endswith("ing"):
        t = t[:-3]
    elif len(t) > 3 and t.endswith("s") and not t.endswith("ss"):
        t = t[:-1]
    return t


def _tokens(text: str) -> list[str]:
    return [_stem(w) for w in _WORD.findall(text.lower()) if w not in _STOP]


def _match(q: str, d: str) -> bool:
    if q == d:
        return True
    if len(q) >= 4 and d.startswith(q):
        return True
    return len(d) >= 4 and q.startswith(d)


def _count(tokens: list[str], q: str) -> int:
    return sum(1 for d in tokens if _match(q, d))


def _fields(c: Concept) -> dict[str, list[str]]:
    return {
        "title": _tokens(c.title),
        "slug": _tokens(c.slug.replace("-", " ")),
        "alias": _tokens(" ".join(ALIASES.get(c.slug, []))),
        "summary": _tokens(c.summary),
        "theory": _tokens(c.theory),
        "example": _tokens(c.example or ""),
    }


def _norm(text: str) -> str:
    return " ".join(_WORD.findall(text.lower()))


@dataclass
class SearchResult:
    items: list[Concept] = field(default_factory=list)
    strong: bool = False  # True if the best result matched in title / slug / aliases


def search_ranked(db: Session, q: str) -> SearchResult:
    concepts = db.scalars(select(Concept)).all()
    terms = _tokens(q)
    if not concepts or not terms:
        return SearchResult()

    docs = {c.id: _fields(c) for c in concepts}
    n = len(concepts)

    def df(term: str) -> int:
        return sum(1 for f in docs.values() if any(_count(toks, term) for toks in f.values()))

    # typo tolerance: replace terms found nowhere with the closest known word
    vocab = {t for f in docs.values() for k in ("title", "slug", "alias", "summary") for t in f[k] if len(t) >= 4}
    fixed = []
    for t in terms:
        if df(t) == 0 and len(t) >= 4:
            m = difflib.get_close_matches(t, vocab, n=1, cutoff=0.8)
            if m:
                t = m[0]
        fixed.append(t)
    terms = list(dict.fromkeys(fixed))
    idf = {t: math.log(1 + n / (1 + df(t))) for t in terms}

    qn = _norm(q)
    scored: list[tuple[float, bool, Concept]] = []
    for c in concepts:
        f = docs[c.id]
        score, strong = 0.0, False
        for t in terms:
            for fname, w in WEIGHTS.items():
                tf = _count(f[fname], t)
                if tf:
                    score += idf[t] * w * tf / (tf + 1)
                    strong = strong or fname in STRONG_FIELDS
        for phrase in [c.title, *ALIASES.get(c.slug, [])]:
            pn = _norm(phrase)
            if len(pn) >= 3 and (pn in qn or qn in pn):
                score += PHRASE_BONUS
                strong = True
        if score > 0:
            scored.append((score, strong, c))

    scored.sort(key=lambda x: (-x[0], x[2].title))
    return SearchResult(items=[c for _, _, c in scored], strong=bool(scored and scored[0][1]))


def search_concepts(db: Session, q: str, limit: int = 10) -> list[Concept]:
    return search_ranked(db, q).items[:limit]
