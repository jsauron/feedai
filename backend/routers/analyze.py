import json
import logging

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile

from models.photo import AnalyzeResponse, AnalyzedPhoto, PhotoScores
from services.color_grading import apply_color_grading, score_image
from services.score_normalize import normalize_scores
from services.usage_limits import RateLimitExceeded, check_analyze_rate_limit, client_ip

logger = logging.getLogger(__name__)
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


def _is_image_upload(upload: UploadFile) -> bool:
    content_type = (upload.content_type or "").lower()
    if content_type in ALLOWED_IMAGE_TYPES:
        return True
    if content_type.startswith("image/"):
        return True
    name = (upload.filename or "").lower()
    return name.endswith((".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"))


@router.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze_photos(
    request: Request,
    photos: list[UploadFile] = File(...),
    photo_ids: str = Form(...),
    style_id: str = Form("natural_editorial"),
    artistic_direction: str = Form(""),
):
    try:
        ids: list[str] = json.loads(photo_ids)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail="photo_ids JSON invalide") from exc

    if len(ids) != len(photos):
        raise HTTPException(status_code=400, detail="photo_ids et photos doivent avoir la même taille")

    if len(photos) > 5:
        raise HTTPException(status_code=400, detail="Maximum 5 photos par lot")

    try:
        check_analyze_rate_limit(client_ip(request))
    except RateLimitExceeded as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc

    analyzed: list[AnalyzedPhoto] = []
    for index, (upload, photo_id) in enumerate(zip(photos, ids)):
        if not _is_image_upload(upload):
            raise HTTPException(
                status_code=400,
                detail=f"Fichier non-image: {upload.filename} ({upload.content_type})",
            )

        raw = await upload.read()
        if len(raw) > 12 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Image trop volumineuse (max 12 Mo)")

        try:
            _ = apply_color_grading(raw, style_id)
            scores_dict = await score_image(raw, index)
            scores = PhotoScores(**normalize_scores(scores_dict))
        except Exception as exc:
            logger.exception("analyze failed for photo %s", photo_id)
            raise HTTPException(
                status_code=500,
                detail=f"Erreur analyse photo {index + 1}: {exc}",
            ) from exc

        analyzed.append(AnalyzedPhoto(id=photo_id, scores=scores))

    _ = artistic_direction
    return AnalyzeResponse(photos=analyzed)
