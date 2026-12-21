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


class QuizQuestion(BaseModel):
    id: str
    slug: str
    question: str
    options: list[str]
    answer: int          # index into options
    explanation: str


class ChatTurn(BaseModel):
    """One earlier message of the conversation, sent by the browser so the tutor remembers it."""
    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class AskRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1000)
    concept_slug: str | None = None
    level: str = "beginner"  # beginner | experienced
    history: list[ChatTurn] = Field(default_factory=list, max_length=12)


class ToolTrace(BaseModel):
    name: str
    summary: str
    ok: bool = True


class AskResponse(BaseModel):
    answer: str
    sources: list[ConceptBrief]
    model_used: str | None = None
    tools_used: list[ToolTrace] = Field(default_factory=list)
    quiz: list[QuizQuestion] | None = None      # interactive questions the tutor asked the app to show
    lessons: list[ConceptBrief] = Field(default_factory=list)  # lessons the tutor suggests opening


ReportSection = Literal["theory", "example", "animation", "subnet-tool", "tutor-answer", "other"]


class ReportCreate(BaseModel):
    section: ReportSection = "other"
    message: str = Field(min_length=5, max_length=1000)
    context: str = Field(default="", max_length=2000)
    step: int | None = Field(default=None, ge=1, le=60)


class ReportReceipt(BaseModel):
    id: int
    status: str = "received"


class QuizSummary(BaseModel):
    slug: str
    title: str
    count: int
