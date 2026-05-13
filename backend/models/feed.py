from pydantic import BaseModel

from models.photo import PhotoScores


class FeedPhotoInput(BaseModel):
    id: str
    scores: PhotoScores


class FeedVariant(BaseModel):
    id: str
    photo_ids: list[str]


class GenerateFeedRequest(BaseModel):
    style_id: str
    artistic_direction: str = ""
    photos: list[FeedPhotoInput]


class GenerateFeedResponse(BaseModel):
    variants: list[FeedVariant]
