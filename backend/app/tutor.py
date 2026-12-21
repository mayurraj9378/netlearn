from dataclasses import dataclass, field

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import agent, llm
from .config import settings
from .models import Concept
from .search import search_concepts

SYSTEM = """You are a patient networking tutor for learners from beginner to experienced.
Answer using the CONTEXT lessons when relevant; if the context is insufficient, use your
own networking knowledge but say so briefly. Be accurate and concise. Use a short concrete
example (e.g. real IPs/ports/packets) when it helps. If the question is not about
networking, politely steer back. Never invent protocol details.
Formatting: use simple Markdown (short paragraphs, "-" bullets, "1." steps, **bold** for key
terms, small tables only when comparing). Write domain names, IPs and commands as plain text
or inside `backticks`; never turn them into [links](url)."""


@dataclass
class TutorResult:
    answer: str
    sources: list[Concept]
    model: str
    tools_used: list[dict] = field(default_factory=list)
    quiz: list[dict] | None = None
    lessons: list[Concept] = field(default_factory=list)


def _context(db: Session, question: str, concept_slug: str | None) -> tuple[str, list[Concept]]:
    found: list[Concept] = []
    if concept_slug:
        pinned = db.scalar(select(Concept).where(Concept.slug == concept_slug))
        if pinned:
            found.append(pinned)
    for c in search_concepts(db, question, limit=3):
        if c.id not in {x.id for x in found}:
            found.append(c)
    found = found[:3]
    text = "\n\n".join(f"## {c.title}\n{c.summary}\n{c.theory}\n{c.example}" for c in found) or "(none)"
    return text, found


def answer_question(db: Session, question: str, concept_slug: str | None, level: str, history: list[dict] | None = None) -> TutorResult:
    history = [{"role": h["role"], "content": h["content"]} for h in (history or []) if h["role"] in ("user", "assistant")][-8:]
    context_text, sources = _context(db, question, concept_slug)

    if settings.agent_enabled:
        try:
            res = agent.run(db, question, context_text, level, history, concept_slug)
            return TutorResult(
                answer=res.answer, sources=sources, model=res.model, tools_used=res.ctx.trace,
                quiz=res.ctx.quiz, lessons=list(res.ctx.lessons.values())[:4],
            )
        except llm.LLMUnavailable:
            pass  # no model supports tool calling right now: fall back to the plain tutor below

    style = "Explain simply, avoid jargon." if level == "beginner" else "Be technical and precise; skip basics."
    messages = [
        {"role": "system", "content": f"{SYSTEM}\n{style}"},
        *history,
        {"role": "user", "content": f"CONTEXT:\n{context_text}\n\nQUESTION: {question}"},
    ]
    answer, model = llm.chat(messages)
    return TutorResult(answer=answer, sources=sources, model=model)
