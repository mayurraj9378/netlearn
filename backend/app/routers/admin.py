"""Owner tools for the live site. Everything here needs a login whose account ID is listed in ADMIN_USER_IDS."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..deps import get_admin_user
from ..models import Bookmark, CompletedLesson, Concept, DrillStat, LessonReport, QuizResult, ReportAuthor, User
from ..schemas import AdminReport, AdminSummary, AdminUser

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(get_admin_user)])


def _count(db: Session, column) -> int:
    return db.scalar(select(func.count()).select_from(column)) or 0


@router.get("/summary", response_model=AdminSummary)
def summary(db: Session = Depends(get_db)):
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    return AdminSummary(
        users=_count(db, User),
        users_last_7_days=db.scalar(select(func.count()).select_from(User).where(User.created_at >= week_ago)) or 0,
        open_reports=db.scalar(select(func.count()).select_from(LessonReport).where(LessonReport.status == "open")) or 0,
        resolved_reports=db.scalar(select(func.count()).select_from(LessonReport).where(LessonReport.status == "resolved")) or 0,
        quiz_attempts=db.scalar(select(func.coalesce(func.sum(QuizResult.attempts), 0))) or 0,
        drill_answers=db.scalar(select(func.coalesce(func.sum(DrillStat.attempts), 0))) or 0,
        lessons=_count(db, Concept),
        bookmarks=_count(db, Bookmark),
        completed_lessons=_count(db, CompletedLesson),
    )


@router.get("/reports", response_model=list[AdminReport])
def reports(status: str = Query("open", pattern="^(open|resolved|all)$"), limit: int = Query(100, ge=1, le=500), db: Session = Depends(get_db)):
    stmt = select(LessonReport, User.email).outerjoin(ReportAuthor, ReportAuthor.report_id == LessonReport.id) \
        .outerjoin(User, User.id == ReportAuthor.user_id).order_by(LessonReport.created_at.desc()).limit(limit)
    if status != "all":
        stmt = stmt.where(LessonReport.status == status)
    return [
        AdminReport(id=r.id, slug=r.concept_slug, section=r.section, step=r.step, message=r.message, context=r.context[:600],
                    status=r.status, created_at=r.created_at.isoformat(), reporter=email)
        for r, email in db.execute(stmt).all()
    ]


def _set_status(db: Session, report_id: int, status: str) -> None:
    report = db.get(LessonReport, report_id)
    if report is None:
        raise HTTPException(404, "Report not found")
    report.status = status
    report.resolved_at = datetime.now(timezone.utc) if status == "resolved" else None
    db.commit()


@router.post("/reports/{report_id}/resolve", status_code=204)
def resolve(report_id: int, db: Session = Depends(get_db)):
    _set_status(db, report_id, "resolved")


@router.post("/reports/{report_id}/reopen", status_code=204)
def reopen(report_id: int, db: Session = Depends(get_db)):
    _set_status(db, report_id, "open")


@router.get("/users", response_model=list[AdminUser])
def users(limit: int = Query(200, ge=1, le=1000), db: Session = Depends(get_db)):
    taken = dict(db.execute(select(QuizResult.user_id, func.count()).group_by(QuizResult.user_id)).all())
    rows = db.scalars(select(User).order_by(User.created_at.desc()).limit(limit)).all()
    return [
        AdminUser(id=u.id, email=u.email, name=u.name, created_at=u.created_at.isoformat(),
                  quizzes_taken=taken.get(u.id, 0), is_admin=u.id in settings.admin_ids)
        for u in rows
    ]
