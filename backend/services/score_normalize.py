"""Normalise les scores IA (OpenAI ou mock) vers le schéma PhotoScores."""

from __future__ import annotations

from typing import Any

CATEGORIES = ("portrait", "landscape", "lifestyle", "sport", "detail", "selfie", "animal")

# Ordre d'alternance sur la grille Instagram (variante principale)
FEED_RHYTHM_ORDER = ("portrait", "selfie", "animal", "landscape")


def _clamp_int(value: Any, default: int = 50) -> int:
    try:
        n = int(float(value))
    except (TypeError, ValueError):
        return default
    return max(0, min(100, n))


def feed_rhythm_bucket(category: str) -> str:
    """Regroupe les catégories IA vers portrait / selfie / animal / paysage."""
    cat = (category or "lifestyle").lower().strip()
    if cat == "animals":
        cat = "animal"
    if cat in FEED_RHYTHM_ORDER:
        return cat
    if cat in ("landscape", "sport"):
        return "landscape"
    if cat == "selfie":
        return "selfie"
    # lifestyle, detail → portrait
    return "portrait"


def normalize_scores(raw: dict[str, Any]) -> dict[str, Any]:
    category = str(raw.get("category", "lifestyle")).lower().strip()
    if category == "animals":
        category = "animal"
    if category not in CATEGORIES:
        category = "lifestyle"

    sharpness = _clamp_int(raw.get("sharpness"))
    exposure = _clamp_int(raw.get("exposure"))
    composition = _clamp_int(raw.get("composition"))
    aesthetic = _clamp_int(raw.get("aesthetic"))
    naturalness = _clamp_int(raw.get("naturalness"))
    overall = _clamp_int(raw.get("overall"))
    if overall == 50 and "overall" not in raw:
        overall = int((sharpness + exposure + composition + aesthetic + naturalness) / 5)

    reject = raw.get("reject")
    if isinstance(reject, str):
        reject = reject.lower() in ("true", "1", "yes")
    elif reject is None:
        reject = overall < 32 or sharpness < 30
    else:
        reject = bool(reject)

    reason = str(raw.get("reason") or ("Qualité insuffisante" if reject else "Photo retenue"))

    return {
        "sharpness": sharpness,
        "exposure": exposure,
        "composition": composition,
        "aesthetic": aesthetic,
        "naturalness": naturalness,
        "overall": overall,
        "category": category,
        "reject": reject,
        "reason": reason,
    }
