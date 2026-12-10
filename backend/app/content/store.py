import json
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Concept
from .schema import LessonBody

ROOT = Path(__file__).resolve().parents[2] / "content"
TOPICS_FILE = ROOT / "topics.json"
DRAFTS = ROOT / "drafts"
APPROVED = ROOT / "approved"

FIELDS = ("slug", "title", "category", "level", "summary", "theory", "example", "diagram")


def load_topics() -> list[dict]:
    return json.loads(TOPICS_FILE.read_text(encoding="utf-8"))


def _path(folder: Path, slug: str) -> Path:
    return folder / f"{slug}.json"


def exists(folder: Path, slug: str) -> bool:
    return _path(folder, slug).exists()


def save(folder: Path, data: dict) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    p = _path(folder, data["slug"])
    p.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    return p


def load(folder: Path, slug: str) -> dict:
    return json.loads(_path(folder, slug).read_text(encoding="utf-8"))


def slugs(folder: Path) -> list[str]:
    return sorted(p.stem for p in folder.glob("*.json"))


def approve(slug: str) -> None:
    """Re-validate the (possibly hand-edited) draft, then move it to approved/."""
    data = load(DRAFTS, slug)
    LessonBody(**{k: data[k] for k in ("summary", "theory", "example", "diagram")})
    data.setdefault("meta", {})["status"] = "approved"
    data["meta"]["reviewed_at"] = datetime.now(timezone.utc).isoformat()
    save(APPROVED, data)
    _path(DRAFTS, slug).unlink()


def reject(slug: str) -> None:
    _path(DRAFTS, slug).unlink()


def publish(db: Session) -> tuple[int, int]:
    """Upsert every approved lesson into the DB. Returns (created, updated)."""
    created = updated = 0
    for slug in slugs(APPROVED):
        data = load(APPROVED, slug)
        row = db.scalar(select(Concept).where(Concept.slug == slug))
        if row is None:
            db.add(Concept(**{k: data[k] for k in FIELDS}))
            created += 1
        else:
            for k in FIELDS:
                setattr(row, k, data[k])
            updated += 1
    db.commit()
    return created, updated
