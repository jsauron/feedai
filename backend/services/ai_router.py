"""
Routage OpenAI — local d'abord, vision IA en secours (quota, clé absente, force explicite).
"""

from __future__ import annotations

import os
from enum import Enum


class AiTask(str, Enum):
    SCORING = "scoring"
    CAPTIONS = "captions"
    RETOUCH_ADVISOR = "retouch_advisor"
    CURATE_FEED = "curate_feed"
    REFINE_CAROUSELS = "refine_carousels"


def _truthy(name: str, default: bool = False) -> bool:
    raw = os.getenv(name, "").strip().lower()
    if not raw:
        return default
    return raw in ("1", "true", "yes", "on")


def local_first_enabled() -> bool:
    """FEEDAI_LOCAL_FIRST=true (défaut) : légendes & retouche sans OpenAI."""
    return _truthy("FEEDAI_LOCAL_FIRST", default=True)


def has_openai_key() -> bool:
    return bool(os.getenv("OPENAI_API_KEY", "").strip())


def should_use_openai(task: AiTask, *, force: bool = False) -> bool:
    """
    True = réserver un slot et appeler OpenAI.
    False = pipeline local (retouche, légendes, scoring heuristique).
    """
    if not has_openai_key():
        return False

    from services.usage_limits import try_acquire_openai_slot

    if task == AiTask.CAPTIONS:
        if force:
            return try_acquire_openai_slot()
        if local_first_enabled() and not _truthy("CAPTIONS_PREFER_AI", default=False):
            return False
        return try_acquire_openai_slot()

    if task == AiTask.SCORING:
        if _truthy("SCORING_LOCAL_ONLY", default=False):
            return False
        if force:
            return try_acquire_openai_slot()
        # Vision : OpenAI si slot dispo, sinon local_vision (pas de mock aléatoire)
        return try_acquire_openai_slot()

    if task == AiTask.RETOUCH_ADVISOR:
        if not _truthy("RETOUCH_AI_ADVISOR", default=False):
            return False
        return try_acquire_openai_slot()

    if task == AiTask.CURATE_FEED:
        return _truthy("OPENAI_CURATE_FEED", default=False) and try_acquire_openai_slot()

    if task == AiTask.REFINE_CAROUSELS:
        return _truthy("OPENAI_REFINE_CAROUSELS", default=False) and try_acquire_openai_slot()

    return False
