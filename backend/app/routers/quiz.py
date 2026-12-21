from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import quiz
from ..db import get_db
from ..models import Concept
from ..schemas import QuizQuestion, QuizSummary

router = APIRouter()


@router.get("/quizzes", response_model=list[QuizSummary])
def list_quizzes(db: Session = Depends(get_db)):
    """Lessons that have a quiz (and are published), with their question counts."""
    counts = quiz.counts()
    rows = db.execute(select(Concept.slug, Concept.title).order_by(Concept.category, Concept.title)).all()
    return [QuizSummary(slug=s, title=t, count=counts[s]) for s, t in rows if s in counts]


@router.get("/quiz/mixed", response_model=list[QuizQuestion])
def mixed_quiz(n: int = Query(10, ge=1, le=30)):
    return quiz.mixed(n)


@router.get("/concepts/{slug}/quiz", response_model=list[QuizQuestion])
def lesson_quiz(slug: str, n: int = Query(5, ge=1, le=20)):
    questions = quiz.sample(slug, n)
    if questions is None:
        raise HTTPException(404, "No quiz for this lesson yet")
    return questions
