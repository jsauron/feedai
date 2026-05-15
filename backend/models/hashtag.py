from typing import List, Literal

from pydantic import BaseModel, Field

HashtagMode = Literal["none", "discreet", "discovery"]


class HashtagRequestBody(BaseModel):
    style_id: str = "natural_editorial"
    category: str = "lifestyle"
    artistic_direction: str = ""
    mode: HashtagMode = "discreet"
    location_hint: str = ""


class HashtagResponse(BaseModel):
    hashtags: List[str] = Field(default_factory=list)
    mode: HashtagMode = "discreet"
