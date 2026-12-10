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
