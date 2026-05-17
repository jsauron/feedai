from __future__ import annotations

import os

from fastapi import APIRouter

router = APIRouter()


def _flag(name: str, default: bool) -> bool:
    raw = os.getenv(name, "").strip().lower()
    if not raw:
        return default
    return raw in ("1", "true", "yes", "on")


@router.get("/api/feature-flags")
async def feature_flags():
    return {
        "ai_enabled": _flag("FEATURE_AI_ENABLED", True),
        "notifications_enabled": _flag("FEATURE_NOTIFICATIONS_ENABLED", True),
        "uploads_enabled": _flag("FEATURE_UPLOADS_ENABLED", True),
        "publishing_enabled": _flag("FEATURE_PUBLISHING_ENABLED", True),
        "beta_features_enabled": _flag("FEATURE_BETA_ENABLED", False),
    }
