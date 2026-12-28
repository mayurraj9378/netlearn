from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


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


# ---------------------------------------------------------------- accounts and progress
import re as _re  # noqa: E402

_EMAIL = _re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")


def _clean_email(value: str) -> str:
    value = value.strip().lower()
    if len(value) > 254 or not _EMAIL.match(value):
        raise ValueError("Enter a valid email address")
    return value


class RegisterIn(BaseModel):
    email: str
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(default="", max_length=60)

    @field_validator("email")
    @classmethod
    def _email(cls, v):
        return _clean_email(v)

    @field_validator("name")
    @classmethod
    def _name(cls, v):
        return " ".join(v.split())


class LoginIn(BaseModel):
    email: str
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def _email(cls, v):
        return _clean_email(v)


class DeleteAccountIn(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    name: str
    is_admin: bool = False


class TokenOut(BaseModel):
    token: str
    user: UserOut


class DrillOut(BaseModel):
    attempts: int = 0
    correct: int = 0
    streak: int = 0
    bestStreak: int = 0


class QuizEntry(BaseModel):
    best: int
    last: int
    total: int
    attempts: int
    at: str


class ProgressOut(BaseModel):
    drill: DrillOut
    quizzes: dict[str, QuizEntry]
    bookmarks: list[str]
    completed: list[str]


class QuizResultIn(BaseModel):
    slug: str = Field(min_length=1, max_length=120)
    score: int = Field(ge=0, le=30)
    total: int = Field(ge=1, le=30)


class DrillIn(BaseModel):
    correct: bool


class ImportQuiz(BaseModel):
    best: int = Field(ge=0, le=30)
    last: int = Field(ge=0, le=30)
    total: int = Field(ge=1, le=30)
    attempts: int = Field(ge=1, le=10000)


class ImportIn(BaseModel):
    drill: DrillOut = DrillOut()
    quizzes: dict[str, ImportQuiz] = Field(default_factory=dict, max_length=60)


class PathLesson(BaseModel):
    slug: str
    title: str


class LearningPath(BaseModel):
    id: str
    title: str
    level: str
    description: str
    lessons: list[PathLesson]


class AdminSummary(BaseModel):
    users: int
    users_last_7_days: int
    open_reports: int
    resolved_reports: int
    quiz_attempts: int
    drill_answers: int
    lessons: int
    bookmarks: int
    completed_lessons: int


class AdminReport(BaseModel):
    id: int
    slug: str
    section: str
    step: int | None
    message: str
    context: str
    status: str
    created_at: str
    reporter: str | None


class AdminUser(BaseModel):
    id: int
    email: str
    name: str
    created_at: str
    quizzes_taken: int
    is_admin: bool
