from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import tutor
from ..db import get_db
from ..llm import LLMUnavailable
from ..schemas import AskRequest, AskResponse, ConceptBrief

router = APIRouter(prefix="/api/tutor", tags=["tutor"])


@router.post("/ask", response_model=AskResponse)
def ask(req: AskRequest, db: Session = Depends(get_db)):
    try:
        answer, sources, model = tutor.answer_question(db, req.question, req.concept_slug, req.level)
    except LLMUnavailable as e:
        raise HTTPException(503, f"No AI model available. Check .env keys / Ollama. ({e})")
    return AskResponse(
        answer=answer,
        sources=[ConceptBrief.model_validate(c) for c in sources],
        model_used=model,
    )
