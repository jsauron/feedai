from __future__ import annotations

import base64
import json
import logging
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile

from deps.auth import require_api_user
from models.photo import AnalyzePhotoError, AnalyzeResponse, AnalyzedPhoto, PhotoScores
from services.color_grading import apply_color_grading, score_image
from services.style_directions import resolve_artistic_direction
from services.image_validation import clamp_text, validate_image_bytes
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


@router.post("/analyze", response_model=AnalyzeResponse, include_in_schema=False)
@router.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze_photos(
    request: Request,
    photos: list[UploadFile] = File(...),
    photo_ids: str = Form(...),
    style_id: str = Form("natural_editorial"),
    artistic_direction: str = Form(""),
    grade_intensity: float = Form(0.85),
    _user: Optional[str] = Depends(require_api_user),
):
    artistic_direction = resolve_artistic_direction(
        style_id, clamp_text(artistic_direction, 500)
    )
    grade_intensity = max(0.35, min(1.0, float(grade_intensity)))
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
    errors: list[AnalyzePhotoError] = []

    for index, (upload, photo_id) in enumerate(zip(photos, ids)):
        if not _is_image_upload(upload):
            errors.append(
                AnalyzePhotoError(
                    photo_id=photo_id,
                    detail=f"Fichier non-image: {upload.filename}",
                )
            )
            continue

        raw = await upload.read()
        try:
            raw = validate_image_bytes(raw, max_bytes=12 * 1024 * 1024)
        except HTTPException as exc:
            errors.append(AnalyzePhotoError(photo_id=photo_id, detail=str(exc.detail)))
            continue

        try:
            from services.mono_selection import analyze_image_traits

            traits = analyze_image_traits(raw)
            grade_category = str(traits.get("category", "lifestyle"))
            graded_bytes = apply_color_grading(
                raw,
                style_id,
                artistic_direction,
                grade_category,
                grade_intensity=grade_intensity,
            )
            scores_dict = await score_image(graded_bytes, index, style_id, artistic_direction)
            scores = PhotoScores(**normalize_scores(scores_dict))
            graded_b64 = base64.b64encode(graded_bytes).decode("ascii")
        except HTTPException as exc:
            errors.append(AnalyzePhotoError(photo_id=photo_id, detail=str(exc.detail)))
            continue
        except Exception:
            logger.exception("analyze failed for photo %s", photo_id)
            errors.append(
                AnalyzePhotoError(
                    photo_id=photo_id,
                    detail=f"Erreur lors de l’analyse de la photo {index + 1}.",
                )
            )
            continue

        analyzed.append(
            AnalyzedPhoto(
                id=photo_id,
                scores=scores,
                graded_image_base64=graded_b64,
            )
        )

    if not analyzed and errors:
        raise HTTPException(
            status_code=422,
            detail="Aucune photo exploitable dans ce lot. Vérifie format, taille et contenu.",
        )

    return AnalyzeResponse(photos=analyzed, errors=errors)


@router.post("/api/preview-grade")
async def preview_grade(
    photo: UploadFile = File(...),
    style_id: str = Form("natural_editorial"),
    grade_intensity: float = Form(0.85),
    _user: Optional[str] = Depends(require_api_user),
):
    """Aperçu rapide retouche (1 photo) pour le curseur d'intensité mobile."""
    if not _is_image_upload(photo):
        raise HTTPException(status_code=400, detail="Fichier image requis")

    raw = await photo.read()
    raw = validate_image_bytes(raw, max_bytes=8 * 1024 * 1024)

    artistic_direction = resolve_artistic_direction(style_id, "")
    grade_intensity = max(0.35, min(1.0, float(grade_intensity)))

    try:
        from services.mono_selection import analyze_image_traits

        traits = analyze_image_traits(raw)
        grade_category = str(traits.get("category", "lifestyle"))
        graded_bytes = apply_color_grading(
            raw,
            style_id,
            artistic_direction,
            grade_category,
            grade_intensity=grade_intensity,
        )
        graded_b64 = base64.b64encode(graded_bytes).decode("ascii")
    except Exception:
        logger.exception("preview-grade failed")
        raise HTTPException(
            status_code=500,
            detail="Aperçu retouche indisponible. Réessaie.",
        ) from None

    return {
        "graded_image_base64": graded_b64,
        "grade_intensity": grade_intensity,
        "style_id": style_id,
    }
