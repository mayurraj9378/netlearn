from datetime import datetime, timezone

from sqlalchemy import DateTime, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


class Concept(Base):
    __tablename__ = "concepts"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(200), index=True)
    category: Mapped[str] = mapped_column(String(60), index=True)
    level: Mapped[str] = mapped_column(String(20), default="beginner")  # beginner | intermediate | advanced
    summary: Mapped[str] = mapped_column(Text)
    theory: Mapped[str] = mapped_column(Text)
    example: Mapped[str] = mapped_column(Text, default="")
    diagram: Mapped[str] = mapped_column(Text, default="")  # Mermaid source
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class LessonReport(Base):
    """A learner's 'flag a problem' report about a lesson, section, animation step or tutor answer."""

    __tablename__ = "lesson_reports"

    id: Mapped[int] = mapped_column(primary_key=True)
    concept_slug: Mapped[str] = mapped_column(String(120), index=True)
    section: Mapped[str] = mapped_column(String(30), default="other")
    step: Mapped[int | None] = mapped_column(nullable=True)           # animation step number, if any
    message: Mapped[str] = mapped_column(Text)
    context: Mapped[str] = mapped_column(Text, default="")            # e.g. the tutor answer that was flagged
    status: Mapped[str] = mapped_column(String(20), default="open", index=True)  # open | resolved
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
