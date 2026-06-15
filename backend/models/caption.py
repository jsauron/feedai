from typing import List, Literal, Optional

from pydantic import BaseModel, Field

CaptionTone = Literal["short", "mood", "story"]
CaptionCategory = Literal[
    "minimal",
    "ambiance",
    "poetic",
    "decale",
    "travel",
    "intimate",
    "quote",
]


class CaptionRequest(BaseModel):
    style_id: str = "natural_editorial"
    style_name: str = "FeedAI"
    artistic_direction: str = ""
    category: str = "lifestyle"
    score_reason: str = ""
    tone: CaptionTone = "mood"
    caption_category: CaptionCategory = "ambiance"
    slot_index: Optional[int] = Field(default=None, ge=0, le=200)
    slot_kind: str = ""


class CaptionResponse(BaseModel):
    captions: List[str] = Field(min_length=1, max_length=3)
