from sqlalchemy import select
from sqlalchemy.orm import Session

from . import llm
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


def answer_question(db: Session, question: str, concept_slug: str | None, level: str):
    context: list[Concept] = []
    if concept_slug:
        pinned = db.scalar(select(Concept).where(Concept.slug == concept_slug))
        if pinned:
            context.append(pinned)
    for c in search_concepts(db, question, limit=3):
        if c.id not in {x.id for x in context}:
            context.append(c)
    context = context[:3]

    ctx_text = "\n\n".join(f"## {c.title}\n{c.summary}\n{c.theory}\n{c.example}" for c in context) or "(none)"
    style = "Explain simply, avoid jargon." if level == "beginner" else "Be technical and precise; skip basics."
    messages = [
        {"role": "system", "content": f"{SYSTEM}\n{style}"},
        {"role": "user", "content": f"CONTEXT:\n{ctx_text}\n\nQUESTION: {question}"},
    ]
    answer, model = llm.chat(messages)
    return answer, context, model