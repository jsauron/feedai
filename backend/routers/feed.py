from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException

from deps.auth import require_api_user
from models.feed import GenerateFeedRequest, GenerateFeedResponse
from services.feed_algorithm import generate_variants

router = APIRouter()


@router.post("/api/generate-feed", response_model=GenerateFeedResponse)
async def generate_feed(
    body: GenerateFeedRequest,
    _user: Optional[str] = Depends(require_api_user),
) -> GenerateFeedResponse:
    if not body.photos:
        raise HTTPException(status_code=400, detail="Aucune photo fournie.")
    variants = await generate_variants(
        body.photos,
        style_id=body.style_id,
        artistic_direction=body.artistic_direction,
    )
    return GenerateFeedResponse(variants=variants)
