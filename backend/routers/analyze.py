from __future__ import annotations

import asyncio
import base64
import json
import logging
import os
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile

from core.config import get_settings
from deps.auth import require_api_user
from models.photo import AnalyzePhotoError, AnalyzeResponse, AnalyzedPhoto, PhotoScores
from services.color_grading import apply_color_grading, score_image
from services.graded_storage import upload_graded_image
from services.style_directions import resolve_artistic_direction
from services.image_validation import (
    clamp_text,
    prepare_analysis_image_bytes,
    validate_image_bytes,
)
from services.score_normalize import normalize_scores
from services.usage_limits import (
    RateLimitExceeded,
    check_analyze_rate_limit,
    check_preview_rate_limit,
    client_ip,
)

logger = logging.getLogger(__name__)
router = APIRouter()


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except ValueError:
        return default


ANALYZE_CONCURRENCY = max(1, _env_int("ANALYZE_CONCURRENCY", 1))
ANALYZE_QUEUE_TIMEOUT_SEC = max(1, _env_int("ANALYZE_QUEUE_TIMEOUT_SEC", 12))
_analyze_semaphore = asyncio.Semaphore(ANALYZE_CONCURRENCY)

ALLOWED_IMAGE_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
    "application/octet-stream",
}

NO_STYLE_ID = "no_style"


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
    user_id: Optional[str] = Depends(require_api_user),
):
    settings = get_settings()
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
        check_analyze_rate_limit(f"user:{user_id}" if user_id else client_ip(request))
    except RateLimitExceeded as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc

    analyzed: list[AnalyzedPhoto] = []
    errors: list[AnalyzePhotoError] = []

    try:
        await asyncio.wait_for(_analyze_semaphore.acquire(), timeout=ANALYZE_QUEUE_TIMEOUT_SEC)
    except TimeoutError as exc:
        raise HTTPException(
            status_code=503,
            detail="Le serveur traite déjà plusieurs analyses. Réessaie dans quelques secondes.",
            headers={"Retry-After": "4"},
        ) from exc

    try:
        for index, (upload, photo_id) in enumerate(zip(photos, ids)):
            if not _is_image_upload(upload):
                errors.append(
                    AnalyzePhotoError(
                        photo_id=photo_id,
                        detail=f"Fichier non-image: {upload.filename}",
                    )
                )
                continue

            try:
                raw = prepare_analysis_image_bytes(
                    await upload.read(),
                    max_bytes=12 * 1024 * 1024,
                    max_edge=1024,
                    quality=84,
                )
            except HTTPException as exc:
                if exc.status_code >= 500:
                    raise
                errors.append(AnalyzePhotoError(photo_id=photo_id, detail=str(exc.detail)))
                continue

            try:
                from services.mono_selection import analyze_image_traits

                traits = analyze_image_traits(raw)
                grade_category = str(traits.get("category", "lifestyle"))
                no_style = style_id.strip().lower() == NO_STYLE_ID
                graded_bytes = (
                    raw
                    if no_style
                    else apply_color_grading(
                        raw,
                        style_id,
                        artistic_direction,
                        grade_category,
                        grade_intensity=grade_intensity,
                    )
                )
                scores_dict = await score_image(graded_bytes, index, style_id, artistic_direction)
                scores = PhotoScores(**normalize_scores(scores_dict))
                storage_result = (
                    None
                    if no_style
                    else await upload_graded_image(
                        graded_bytes,
                        user_id=user_id,
                        photo_id=photo_id,
                    )
                )
                graded_url = storage_result[0] if storage_result else None
                storage_path = storage_result[1] if storage_result else None
                if not no_style and not graded_url and not settings.analyze_return_base64:
                    raise HTTPException(
                        status_code=503,
                        detail="Stockage image temporairement indisponible. Réessaie.",
                    )
                graded_b64 = (
                    base64.b64encode(graded_bytes).decode("ascii")
                    if not no_style and (settings.analyze_return_base64 or graded_url)
                    else None
                )
            except HTTPException as exc:
                if exc.status_code >= 500:
                    raise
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
                    graded_image_url=graded_url,
                    graded_storage_path=storage_path,
                )
            )
    finally:
        _analyze_semaphore.release()

    if not analyzed and errors:
        raise HTTPException(
            status_code=422,
            detail="Aucune photo exploitable dans ce lot. Vérifie format, taille et contenu.",
        )

    return AnalyzeResponse(photos=analyzed, errors=errors)


@router.post("/api/preview-grade")
async def preview_grade(
    request: Request,
    photo: UploadFile = File(...),
    style_id: str = Form("natural_editorial"),
    grade_intensity: float = Form(0.85),
    user_id: Optional[str] = Depends(require_api_user),
):
    """Aperçu rapide retouche (1 photo) pour le curseur d'intensité mobile."""
    if not _is_image_upload(photo):
        raise HTTPException(status_code=400, detail="Fichier image requis")

    try:
        check_preview_rate_limit(f"user:{user_id}" if user_id else client_ip(request))
    except RateLimitExceeded as exc:
        raise HTTPException(status_code=429, detail=str(exc)) from exc

    raw = await photo.read()
    raw = validate_image_bytes(raw, max_bytes=8 * 1024 * 1024)

    artistic_direction = resolve_artistic_direction(style_id, "")
    grade_intensity = max(0.35, min(1.0, float(grade_intensity)))

    try:
        if style_id.strip().lower() == NO_STYLE_ID:
            return {
                "graded_image_base64": base64.b64encode(raw).decode("ascii"),
                "grade_intensity": grade_intensity,
                "style_id": style_id,
            }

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
