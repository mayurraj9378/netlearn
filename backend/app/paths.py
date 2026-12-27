"""Learning paths: ordered lists of lessons, in backend/content/paths.json (read on every request)."""
import json
from pathlib import Path

PATHS_FILE = Path(__file__).resolve().parents[1] / "content" / "paths.json"
LEVELS = {"beginner", "intermediate", "advanced"}


def load() -> list[dict]:
    return json.loads(PATHS_FILE.read_text(encoding="utf-8")) if PATHS_FILE.exists() else []


def validate(paths: list[dict], known_slugs: set[str] | None = None) -> list[str]:
    errors: list[str] = []
    ids: set[str] = set()
    for p in paths:
        pid = p.get("id", "?")
        if pid in ids:
            errors.append(f"{pid}: duplicate path id")
        ids.add(pid)
        if p.get("level") not in LEVELS:
            errors.append(f"{pid}: level must be one of {sorted(LEVELS)}")
        if not p.get("title") or not p.get("description"):
            errors.append(f"{pid}: needs a title and a description")
        lessons = p.get("lessons")
        if not isinstance(lessons, list) or len(lessons) < 2:
            errors.append(f"{pid}: needs at least 2 lessons")
            continue
        if len(set(lessons)) != len(lessons):
            errors.append(f"{pid}: a lesson is listed twice")
        for slug in lessons:
            if known_slugs is not None and slug not in known_slugs:
                errors.append(f"{pid}: unknown lesson '{slug}'")
    return errors
