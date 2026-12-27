from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .. import quiz as quizbank
from ..db import get_db
from ..deps import get_current_user
from ..models import Bookmark, CompletedLesson, Concept, DrillStat, QuizResult, User
from ..schemas import DrillIn, DrillOut, ImportIn, ProgressOut, QuizEntry, QuizResultIn

router = APIRouter(prefix="/me", tags=["my progress"])


def _drill(db: Session, user: User) -> DrillStat:
    row = db.get(DrillStat, user.id)
    if row is None:
        row = DrillStat(user_id=user.id, attempts=0, correct=0, streak=0, best_streak=0)
        db.add(row)
    return row


def _progress(db: Session, user: User) -> ProgressOut:
    d = db.get(DrillStat, user.id)
    quizzes = {
        r.slug: QuizEntry(best=r.best, last=r.last, total=r.total, attempts=r.attempts, at=r.updated_at.isoformat())
        for r in db.scalars(select(QuizResult).where(QuizResult.user_id == user.id))
    }
    return ProgressOut(
        drill=DrillOut(attempts=d.attempts, correct=d.correct, streak=d.streak, bestStreak=d.best_streak) if d else DrillOut(),
        quizzes=quizzes,
        bookmarks=sorted(db.scalars(select(Bookmark.slug).where(Bookmark.user_id == user.id))),
        completed=sorted(db.scalars(select(CompletedLesson.slug).where(CompletedLesson.user_id == user.id))),
    )


def _valid_quiz_slug(slug: str) -> bool:
    return slug == "mixed" or slug in quizbank.counts()


def _require_lesson(db: Session, slug: str) -> None:
    if not db.scalar(select(Concept.id).where(Concept.slug == slug)):
        raise HTTPException(404, "Lesson not found")


@router.get("/progress", response_model=ProgressOut)
def get_progress(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _progress(db, user)


@router.post("/quiz-results", response_model=ProgressOut)
def add_quiz_result(body: QuizResultIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not _valid_quiz_slug(body.slug) or body.score > body.total:
        raise HTTPException(422, "Invalid quiz result")
    row = db.scalar(select(QuizResult).where(QuizResult.user_id == user.id, QuizResult.slug == body.slug))
    if row is None:
        row = QuizResult(user_id=user.id, slug=body.slug, best=0, last=0, total=0, attempts=0)
        db.add(row)
    row.best, row.last, row.total = max(row.best, body.score), body.score, body.total
    row.attempts += 1
    row.updated_at = datetime.now(timezone.utc)
    db.commit()
    return _progress(db, user)


@router.post("/drill", response_model=ProgressOut)
def add_drill_answer(body: DrillIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    d = _drill(db, user)
    d.attempts += 1
    d.correct += 1 if body.correct else 0
    d.streak = d.streak + 1 if body.correct else 0
    d.best_streak = max(d.best_streak, d.streak)
    db.commit()
    return _progress(db, user)


@router.post("/import", response_model=ProgressOut)
def import_local_progress(body: ImportIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Copies progress that was saved in the browser before the user signed up. Only works while the account has none."""
    existing = db.get(DrillStat, user.id)
    has_quiz = db.scalar(select(QuizResult.id).where(QuizResult.user_id == user.id))
    if (existing and existing.attempts) or has_quiz:
        return _progress(db, user)
    dr = body.drill
    if dr.correct <= dr.attempts <= 100000 and dr.bestStreak >= dr.streak >= 0:
        d = _drill(db, user)
        d.attempts, d.correct, d.streak, d.best_streak = dr.attempts, dr.correct, dr.streak, dr.bestStreak
    for slug, q in body.quizzes.items():
        if _valid_quiz_slug(slug) and q.best <= q.total and q.last <= q.total:
            db.add(QuizResult(user_id=user.id, slug=slug, best=q.best, last=q.last, total=q.total, attempts=q.attempts))
    db.commit()
    return _progress(db, user)


@router.delete("/progress", status_code=204)
def reset_progress(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Clears quiz and drill results. Bookmarks and completed lessons are kept."""
    db.execute(delete(QuizResult).where(QuizResult.user_id == user.id))
    db.execute(delete(DrillStat).where(DrillStat.user_id == user.id))
    db.commit()


@router.put("/bookmarks/{slug}", status_code=204)
def add_bookmark(slug: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_lesson(db, slug)
    if not db.scalar(select(Bookmark.id).where(Bookmark.user_id == user.id, Bookmark.slug == slug)):
        db.add(Bookmark(user_id=user.id, slug=slug))
        db.commit()


@router.delete("/bookmarks/{slug}", status_code=204)
def remove_bookmark(slug: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.execute(delete(Bookmark).where(Bookmark.user_id == user.id, Bookmark.slug == slug))
    db.commit()


@router.put("/completed/{slug}", status_code=204)
def mark_completed(slug: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _require_lesson(db, slug)
    if not db.scalar(select(CompletedLesson.id).where(CompletedLesson.user_id == user.id, CompletedLesson.slug == slug)):
        db.add(CompletedLesson(user_id=user.id, slug=slug))
        db.commit()


@router.delete("/completed/{slug}", status_code=204)
def unmark_completed(slug: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.execute(delete(CompletedLesson).where(CompletedLesson.user_id == user.id, CompletedLesson.slug == slug))
    db.commit()
