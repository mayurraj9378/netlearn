from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import tutor
from ..db import get_db
from ..llm import LLMUnavailable
from ..schemas import AskRequest, AskResponse, ConceptBrief, QuizQuestion, ToolTrace

router = APIRouter(prefix="/api/tutor", tags=["tutor"])


@router.post("/ask", response_model=AskResponse)
def ask(req: AskRequest, db: Session = Depends(get_db)):
    try:
        res = tutor.answer_question(
            db, req.question, req.concept_slug, req.level, [h.model_dump() for h in req.history]
        )
    except LLMUnavailable as e:
        raise HTTPException(503, f"No AI model available. Check .env keys / Ollama. ({e})")
    return AskResponse(
        answer=res.answer,
        sources=[ConceptBrief.model_validate(c) for c in res.sources],
        model_used=res.model,
        tools_used=[ToolTrace(**t) for t in res.tools_used],
        quiz=[QuizQuestion(**q) for q in res.quiz] if res.quiz else None,
        lessons=[ConceptBrief.model_validate(c) for c in res.lessons],
    )
