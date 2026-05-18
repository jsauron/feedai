from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile

from deps.auth import require_api_user
from models.caption import CaptionResponse
from services.caption_generator import generate_captions
from services.style_directions import resolve_artistic_direction
from services.image_validation import clamp_text, validate_image_bytes
from services.usage_limits import RateLimitExceeded, check_captions_rate_limit, client_ip

router = APIRouter()

ALLOWED_IMAGE_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
    "application/octet-stream",
}


@router.post("/api/captions", response_model=CaptionResponse)
async def create_captions(
    request: Request,
    photo: UploadFile = File(...),
    style_id: str = Form("natural_editorial"),
    style_name: str = Form("FeedAI"),
    artistic_direction: str = Form(""),
    category: str = Form("lifestyle"),
    score_reason: str = Form(""),
    tone: str = Form("mood"),
    caption_category: str = Form("ambiance"),
    slot_index: str = Form(""),
    slot_kind: str = Form(""),
    force_ai: str = Form("false"),
    user_id: Optional[str] = Depends(require_api_user),
):
    try:
        check_captions_rate_limit(f"user:{user_id}" if user_id else client_ip(request))
    except RateLimitExceeded as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc

    content_type = (photo.content_type or "").lower()
    if content_type not in ALLOWED_IMAGE_TYPES and not content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Fichier image requis")

    raw = await photo.read()
    raw = validate_image_bytes(raw, max_bytes=8 * 1024 * 1024)

    use_ai = force_ai.strip().lower() in ("1", "true", "yes", "on")
    slot_idx: int | None = None
    if slot_index.strip().isdigit():
        slot_idx = int(slot_index.strip())

    captions = await generate_captions(
        raw,
        style_name=clamp_text(style_name, 80),
        style_id=clamp_text(style_id, 64),
        artistic_direction=resolve_artistic_direction(
            clamp_text(style_id, 64), clamp_text(artistic_direction, 500)
        ),
        category=clamp_text(category, 32),
        score_reason=clamp_text(score_reason, 300),
        tone=clamp_text(tone, 16),
        caption_category=clamp_text(caption_category, 24),
        slot_index=slot_idx,
        slot_kind=clamp_text(slot_kind, 16),
        force_ai=use_ai,
    )
    return CaptionResponse(captions=captions)
