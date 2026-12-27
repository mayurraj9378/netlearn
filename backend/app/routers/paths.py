from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import paths
from ..db import get_db
from ..models import Concept
from ..schemas import LearningPath, PathLesson

router = APIRouter(tags=["learning paths"])


@router.get("/paths", response_model=list[LearningPath])
def list_paths(db: Session = Depends(get_db)):
    """Public. Only lessons that are published are listed. Progress is worked out in the browser from /api/me/progress."""
    titles = dict(db.execute(select(Concept.slug, Concept.title)).all())
    out = []
    for p in paths.load():
        lessons = [PathLesson(slug=s, title=titles[s]) for s in p["lessons"] if s in titles]
        if lessons:
            out.append(LearningPath(id=p["id"], title=p["title"], level=p["level"], description=p["description"], lessons=lessons))
    return out
