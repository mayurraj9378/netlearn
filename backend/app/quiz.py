"""Quiz bank: backend/content/quizzes.json. Read on every request, so edits need no restart.

Format:  { "<lesson-slug>": [ {"q": "...", "correct": "...", "wrong": ["..", "..", ".."], "explain": "..."} ] }
The API shuffles the options every time, so the position of the right answer is random.
"""
import json
import random
from pathlib import Path

QUIZ_FILE = Path(__file__).resolve().parents[1] / "content" / "quizzes.json"


def load() -> dict[str, list[dict]]:
    if not QUIZ_FILE.exists():
        return {}
    return json.loads(QUIZ_FILE.read_text(encoding="utf-8"))


def validate(data: dict) -> list[str]:
    """Return a list of problems (empty list = the bank is valid)."""
    errors: list[str] = []
    seen: set[str] = set()
    for slug, items in data.items():
        if not isinstance(items, list) or not items:
            errors.append(f"{slug}: needs a non-empty list of questions")
            continue
        for i, it in enumerate(items, 1):
            where = f"{slug} #{i}"
            if not isinstance(it, dict):
                errors.append(f"{where}: must be an object")
                continue
            q, correct, wrong, explain = it.get("q"), it.get("correct"), it.get("wrong"), it.get("explain")
            if not isinstance(q, str) or len(q) < 10:
                errors.append(f"{where}: missing or too short question")
            elif q in seen:
                errors.append(f"{where}: duplicate question")
            else:
                seen.add(q)
            if not isinstance(correct, str) or not correct.strip():
                errors.append(f"{where}: missing correct answer")
            if not isinstance(wrong, list) or len(wrong) != 3 or not all(isinstance(w, str) and w.strip() for w in wrong):
                errors.append(f"{where}: needs exactly 3 wrong answers")
            elif isinstance(correct, str) and len({correct, *wrong}) != 4:
                errors.append(f"{where}: the 4 options must all be different")
            if not isinstance(explain, str) or len(explain) < 20:
                errors.append(f"{where}: needs an explanation of at least 20 characters")
    return errors


def _build(slug: str, index: int, item: dict, rng: random.Random) -> dict:
    options = [item["correct"], *item["wrong"]]
    rng.shuffle(options)
    return {
        "id": f"{slug}:{index}",
        "slug": slug,
        "question": item["q"],
        "options": options,
        "answer": options.index(item["correct"]),
        "explanation": item["explain"],
    }


def sample(slug: str, n: int, rng: random.Random | None = None) -> list[dict] | None:
    """n random questions for one lesson, or None if the lesson has no quiz."""
    rng = rng or random.Random()
    items = load().get(slug)
    if not items:
        return None
    picks = rng.sample(range(len(items)), min(n, len(items)))
    return [_build(slug, i, items[i], rng) for i in picks]


def mixed(n: int, rng: random.Random | None = None) -> list[dict]:
    """n random questions across all lessons (no repeats)."""
    rng = rng or random.Random()
    data = load()
    pool = [(slug, i) for slug, items in data.items() for i in range(len(items))]
    picks = rng.sample(pool, min(n, len(pool)))
    return [_build(slug, i, data[slug][i], rng) for slug, i in picks]


def counts() -> dict[str, int]:
    return {slug: len(items) for slug, items in load().items()}
