from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..aliases import RELATED
from ..config import settings
from ..db import get_db
from ..deps import RateLimiter
from ..models import Concept
from ..schemas import ConceptBrief, ConceptDetail, SearchHit
from ..search import search_ranked
from ..semantic import ai_match
from .quiz import router as quiz_router
from .reports import router as reports_router

router = APIRouter(prefix="/api", tags=["concepts"])
router.include_router(reports_router)
router.include_router(quiz_router)

smart_limit = RateLimiter(limit=settings.smart_search_per_hour, window=3600)


@router.get("/concepts", response_model=list[ConceptBrief])
def list_concepts(category: str | None = None, level: str | None = None, db: Session = Depends(get_db)):
    stmt = select(Concept).order_by(Concept.category, Concept.title)
    if category:
        stmt = stmt.where(Concept.category == category)
    if level:
        stmt = stmt.where(Concept.level == level)
    return db.scalars(stmt).all()


@router.get("/concepts/{slug}", response_model=ConceptDetail)
def get_concept(slug: str, db: Session = Depends(get_db)):
    c = db.scalar(select(Concept).where(Concept.slug == slug))
    if not c:
        raise HTTPException(404, "Concept not found")
    return c


@router.get("/concepts/{slug}/related", response_model=list[ConceptBrief])
def related(slug: str, db: Session = Depends(get_db)):
    c = db.scalar(select(Concept).where(Concept.slug == slug))
    if not c:
        raise HTTPException(404, "Concept not found")
    by_slug = {x.slug: x for x in db.scalars(select(Concept)).all()}
    out = [by_slug[s] for s in RELATED.get(slug, []) if s in by_slug and s != slug]
    if len(out) < 3:  # fill up with same-category lessons
        for x in by_slug.values():
            if x.category == c.category and x.slug != slug and x not in out:
                out.append(x)
            if len(out) >= 4:
                break
    return out[:4]


@router.get("/search", response_model=list[SearchHit])
def search(
    request: Request,
    q: str = Query(min_length=1, max_length=200),
    smart: bool = False,
    db: Session = Depends(get_db),
):
    res = search_ranked(db, q)
    hits = [SearchHit.model_validate(c) for c in res.items[:10]]
    if smart and (not res.items or not res.strong):
        smart_limit.check(request.client.host if request.client else "unknown", "Too many AI searches this hour. Normal search still works.")
        ai = ai_match(db, q)
        if ai:
            ai_hits = [SearchHit.model_validate(c).model_copy(update={"via": "ai"}) for c in ai]
            seen = {h.slug for h in ai_hits}
            hits = ai_hits + [h for h in hits if h.slug not in seen]
    return hits[:10]
