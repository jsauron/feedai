from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request

from deps.auth import require_api_user
from models.hashtag import HashtagRequestBody, HashtagResponse
from services.hashtag_suggest import normalize_hashtag_mode, suggest_hashtags
from services.image_validation import clamp_text
from services.style_directions import resolve_artistic_direction
from services.usage_limits import RateLimitExceeded, check_captions_rate_limit, client_ip

router = APIRouter()


@router.post("/api/hashtags", response_model=HashtagResponse)
async def create_hashtags(
    request: Request,
    body: HashtagRequestBody,
    user_id: Optional[str] = Depends(require_api_user),
):
    try:
        check_captions_rate_limit(f"user:{user_id}" if user_id else client_ip(request))
    except RateLimitExceeded as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc

    mode = normalize_hashtag_mode(body.mode)
    style_id = clamp_text(body.style_id, 64)
    hashtags = suggest_hashtags(
        style_id=style_id,
        category=clamp_text(body.category, 32),
        artistic_direction=resolve_artistic_direction(
            style_id, clamp_text(body.artistic_direction, 500)
        ),
        mode=mode,
        location_hint=clamp_text(body.location_hint, 80),
    )
    return HashtagResponse(hashtags=hashtags, mode=mode)
