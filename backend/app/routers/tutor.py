from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from .. import tutor
from ..config import settings
from ..db import get_db
from ..deps import RateLimiter, get_optional_user
from ..llm import LLMUnavailable
from ..models import User
from ..schemas import AskRequest, AskResponse, ConceptBrief, QuizQuestion, ToolTrace

router = APIRouter(prefix="/api/tutor", tags=["tutor"])

# Every tutor question can cost several AI calls on a free quota, so each visitor gets an hourly allowance.
guest_limit = RateLimiter(limit=settings.tutor_guest_per_hour, window=3600)
user_limit = RateLimiter(limit=settings.tutor_user_per_hour, window=3600)


@router.post("/ask", response_model=AskResponse)
def ask(req: AskRequest, request: Request, db: Session = Depends(get_db), user: User | None = Depends(get_optional_user)):
    if user:
        user_limit.check(f"user:{user.id}", "You have used your tutor questions for this hour. Please try again a little later.")
    else:
        ip = request.client.host if request.client else "unknown"
        guest_limit.check(ip, "Guests can ask a limited number of tutor questions per hour. Log in for more, or try again later.")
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
