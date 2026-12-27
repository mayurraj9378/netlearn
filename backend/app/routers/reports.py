"""Learners flag problems in lessons. Reports are read by the owner through `python manage.py reports`."""
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_optional_user
from ..models import Concept, LessonReport, ReportAuthor, User
from ..schemas import ReportCreate, ReportReceipt

router = APIRouter()

MAX_REPORTS = 5          # per visitor ...
WINDOW_SECONDS = 3600    # ... per hour
_hits: dict[str, deque] = defaultdict(deque)  # kept in memory only, never stored in the database


def _check_rate_limit(client: str) -> None:
    now = time.monotonic()
    q = _hits[client]
    while q and now - q[0] > WINDOW_SECONDS:
        q.popleft()
    if len(q) >= MAX_REPORTS:
        raise HTTPException(429, "Too many reports from you in the last hour. Thank you, please try again later.")
    q.append(now)


@router.post("/concepts/{slug}/reports", response_model=ReportReceipt, status_code=201)
def create_report(
    slug: str, body: ReportCreate, request: Request, db: Session = Depends(get_db), user: User | None = Depends(get_optional_user)
):
    if not db.scalar(select(Concept.id).where(Concept.slug == slug)):
        raise HTTPException(404, "Concept not found")
    _check_rate_limit(request.client.host if request.client else "unknown")
    report = LessonReport(
        concept_slug=slug, section=body.section, step=body.step,
        message=body.message.strip(), context=body.context.strip(),
    )
    db.add(report)
    db.commit()
    if user is not None:
        db.add(ReportAuthor(report_id=report.id, user_id=user.id))
        db.commit()
    return ReportReceipt(id=report.id)
