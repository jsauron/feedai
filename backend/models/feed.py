from typing import List, Optional

from pydantic import BaseModel, Field

from models.photo import PhotoScores


class FeedPhotoInput(BaseModel):
    id: str
    scores: PhotoScores
    taken_at: Optional[int] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    """Ordre de sélection galerie (0..n) — aide rafales si EXIF incomplet."""
    import_index: Optional[int] = None


class FeedSlot(BaseModel):
    photo_ids: List[str]
    kind: str = "single"
    reason: str = ""


class FeedVariant(BaseModel):
    id: str
    photo_ids: List[str]
    slots: List[FeedSlot] = []


class GenerateFeedRequest(BaseModel):
    style_id: str
    artistic_direction: str = Field(default="", max_length=500)
    photos: List[FeedPhotoInput] = Field(max_length=50)


class GenerateFeedResponse(BaseModel):
    variants: List[FeedVariant]
