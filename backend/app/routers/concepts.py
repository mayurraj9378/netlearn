from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Concept
from ..schemas import ConceptBrief, ConceptDetail
from ..search import search_concepts

router = APIRouter(prefix="/api", tags=["concepts"])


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


@router.get("/search", response_model=list[ConceptBrief])
def search(q: str = Query(min_length=1, max_length=200), db: Session = Depends(get_db)):
    return search_concepts(db, q)
