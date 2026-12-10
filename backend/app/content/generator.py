import json
from datetime import datetime, timezone

from pydantic import ValidationError

from .. import llm
from .schema import LessonBody

SYSTEM = """You are an expert networking instructor writing accurate lessons for a learning platform.
Audience: freshers to experienced engineers. Be technically correct; never invent protocol details.
Return ONLY one JSON object, no markdown fences, no commentary, with exactly these string keys:
  "summary": one sentence (30-300 chars)
  "theory":  clear explanation, 400-1800 chars, plain text, short paragraphs, use "1." style steps or
             "-" bullets where helpful. Define terms before using them.
  "example": a concrete worked example with realistic values. Use only documentation/private addresses
             (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16,
             2001:db8::/32). Show real field values, packets, commands or calculations step by step.
  "diagram": valid Mermaid source (flowchart TB/LR, sequenceDiagram or stateDiagram-v2), 5-14 lines,
             on separate lines with \\n. In flowcharts ALWAYS wrap labels in double quotes, e.g.
             A["Router 10.0.0.1"] --> B["Switch"]. Do not use parentheses, semicolons or colons
             inside unquoted labels. No markdown fences.
Formatting rule for "theory" and "example": plain text only. Do not use markdown symbols such as
**, #, or backticks. Use simple "-" bullets and "1." numbering, and indent commands with 4 spaces."""


def build_messages(topic: dict, error: str | None = None) -> list[dict]:
    user = (
        f"Topic: {topic['title']}\nCategory: {topic['category']}\nLevel: {topic['level']}\n"
        f"Must cover: {topic.get('focus', '')}\n\nWrite the lesson JSON now."
    )
    if error:
        user += f"\n\nYour previous answer was rejected: {error}\nFix it and return only the JSON object."
    return [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user}]


def extract_json(text: str) -> dict:
    text = text.strip()
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        raise ValueError("no JSON object found in model output")
    return json.loads(text[start : end + 1])


def generate_lesson(topic: dict, chat=None, attempts: int = 3) -> dict:
    """Ask the LLM for a lesson, validate it, retry with the error message on failure."""
    chat = chat or llm.chat
    error = None
    for _ in range(attempts):
        text, model = chat(build_messages(topic, error), max_tokens=5000, temperature=0.3)
        try:
            body = LessonBody(**extract_json(text))
        except (ValueError, ValidationError, TypeError) as e:
            error = str(e)[:400]
            continue
        return {
            "slug": topic["slug"],
            "title": topic["title"],
            "category": topic["category"],
            "level": topic["level"],
            **body.model_dump(),
            "meta": {
                "status": "draft",
                "model": model,
                "generated_at": datetime.now(timezone.utc).isoformat(),
            },
        }
    raise RuntimeError(f"{topic['slug']}: invalid output after {attempts} attempts ({error})")