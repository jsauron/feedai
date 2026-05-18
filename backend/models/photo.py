from typing import List, Optional

from pydantic import BaseModel, Field


class PhotoScores(BaseModel):
    sharpness: int = Field(ge=0, le=100)
    exposure: int = Field(ge=0, le=100)
    composition: int = Field(ge=0, le=100)
    aesthetic: int = Field(ge=0, le=100)
    naturalness: int = Field(ge=0, le=100)
    overall: int = Field(ge=0, le=100)
    category: str
    reject: bool
    reason: str


class AnalyzedPhoto(BaseModel):
    id: str
    uri: str = ""
    width: int = 0
    height: int = 0
    scores: PhotoScores
    graded_image_base64: Optional[str] = None
    graded_image_url: Optional[str] = None
    graded_storage_path: Optional[str] = None


class AnalyzePhotoError(BaseModel):
    photo_id: str
    detail: str


class AnalyzeResponse(BaseModel):
    photos: List[AnalyzedPhoto]
    errors: List[AnalyzePhotoError] = Field(default_factory=list)
