from __future__ import annotations

import logging
import re
from urllib.parse import quote

import httpx

from core.config import get_settings
from services.supabase import service_headers

logger = logging.getLogger("feedai.graded_storage")

SIGNED_URL_TTL_SEC = 60 * 60
_SAFE_SEGMENT = re.compile(r"[^a-zA-Z0-9._=-]+")


def _safe_segment(value: str, *, fallback: str) -> str:
    cleaned = _SAFE_SEGMENT.sub("-", value.strip())[:120].strip(".-")
    return cleaned or fallback


def graded_storage_path(user_id: str | None, photo_id: str) -> str:
    user_part = _safe_segment(user_id or "dev", fallback="dev")
    photo_part = _safe_segment(photo_id, fallback="photo")
    return f"users/{user_part}/graded/{photo_part}.jpg"


async def upload_graded_image(
    image_bytes: bytes,
    *,
    user_id: str | None,
    photo_id: str,
    timeout: float = 12.0,
) -> tuple[str, str] | None:
    """Upload a graded image to Supabase Storage and return signed URL + path."""
    settings = get_settings()
    if not settings.supabase_admin_configured:
        return None

    bucket = settings.supabase_graded_bucket
    path = graded_storage_path(user_id, photo_id)
    encoded_path = quote(path, safe="/")
    headers = {
        **service_headers(settings),
        "Content-Type": "image/jpeg",
        "x-upsert": "true",
        "Cache-Control": "31536000",
    }

    async with httpx.AsyncClient(timeout=timeout) as client:
        upload_res = await client.put(
            f"{settings.supabase_url}/storage/v1/object/{bucket}/{encoded_path}",
            headers=headers,
            content=image_bytes,
        )
        if upload_res.status_code not in (200, 201):
            logger.warning(
                "graded storage upload failed bucket=%s status=%s",
                bucket,
                upload_res.status_code,
            )
            return None

        sign_res = await client.post(
            f"{settings.supabase_url}/storage/v1/object/sign/{bucket}/{encoded_path}",
            headers=service_headers(settings),
            json={"expiresIn": SIGNED_URL_TTL_SEC},
        )
        if sign_res.status_code != 200:
            logger.warning(
                "graded storage signed URL failed bucket=%s status=%s",
                bucket,
                sign_res.status_code,
            )
            return None

    payload = sign_res.json()
    signed_url = payload.get("signedURL")
    if not isinstance(signed_url, str) or not signed_url:
        return None
    if signed_url.startswith("/"):
        signed_url = f"{settings.supabase_url}{signed_url}"
    return signed_url, path
