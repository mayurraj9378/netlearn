from pydantic import BaseModel, Field, field_validator

DIAGRAM_STARTS = ("flowchart", "graph", "sequenceDiagram", "stateDiagram-v2", "classDiagram")


class LessonBody(BaseModel):
    """What the AI must produce. slug/title/category/level come from topics.json, never from the AI."""

    summary: str = Field(min_length=30, max_length=300)
    theory: str = Field(min_length=300)
    example: str = Field(min_length=40)
    diagram: str

    @field_validator("diagram", mode="before")
    @classmethod
    def clean_diagram(cls, v):
        if not isinstance(v, str):
            raise ValueError("diagram must be a string")
        v = v.strip()
        if v.startswith("```"):
            v = v.strip("`")
            v = v.removeprefix("mermaid").strip()
        if not v.startswith(DIAGRAM_STARTS):
            raise ValueError(f"diagram must start with one of {DIAGRAM_STARTS}")
        if "\n" not in v:
            raise ValueError("diagram must be multi-line Mermaid")
        return v
