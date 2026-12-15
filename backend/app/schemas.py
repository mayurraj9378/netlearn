from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ConceptBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    slug: str
    title: str
    category: str
    level: str
    summary: str


class SearchHit(ConceptBrief):
    via: str = "keyword"  # keyword | ai


class ConceptDetail(ConceptBrief):
    theory: str
    example: str
    diagram: str


class AskRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1000)
    concept_slug: str | None = None
    level: str = "beginner"  # beginner | experienced


class AskResponse(BaseModel):
    answer: str
    sources: list[ConceptBrief]
    model_used: str | None = None


ReportSection = Literal["theory", "example", "animation", "subnet-tool", "tutor-answer", "other"]


class ReportCreate(BaseModel):
    section: ReportSection = "other"
    message: str = Field(min_length=5, max_length=1000)
    context: str = Field(default="", max_length=2000)
    step: int | None = Field(default=None, ge=1, le=60)


class ReportReceipt(BaseModel):
    id: int
    status: str = "received"
