"""
Analyse image locale — scoring & catégorie sans OpenAI (secours quota / sans clé).
Heuristiques type labo photo : netteté Laplacian, expo, contraste, saturation, cadrage.
"""

from __future__ import annotations

import hashlib
import io
from typing import Any

import numpy as np
from PIL import Image

CATEGORIES = (
    "portrait",
    "selfie",
    "animal",
    "landscape",
    "lifestyle",
    "sport",
    "detail",
)


def _clamp_score(v: float) -> int:
    return int(max(0, min(100, round(v))))


def _laplacian_variance(gray: np.ndarray) -> float:
    """Variance du Laplacien — proxy netteté."""
    if gray.size < 4:
        return 0.0
    lap = (
        -4 * gray
        + np.roll(gray, 1, axis=0)
        + np.roll(gray, -1, axis=0)
        + np.roll(gray, 1, axis=1)
        + np.roll(gray, -1, axis=1)
    )
    return float(np.var(lap))


def _analyze_rgb(arr: np.ndarray) -> dict[str, float]:
    """arr float32 0-1, shape HxWx3."""
    h, w = arr.shape[:2]
    aspect = w / max(h, 1)
    gray = np.mean(arr, axis=2)
    mean_lum = float(np.mean(gray))
    std_lum = float(np.std(gray))
    sat = float(np.mean(np.max(arr, axis=2) - np.min(arr, axis=2)))

    gray_u8 = (gray * 255.0).astype(np.uint8)
    sharp_var = _laplacian_variance(gray_u8.astype(np.float32))

    # Clipping approximatif
    clip_hi = float(np.mean(gray > 0.98))
    clip_lo = float(np.mean(gray < 0.02))

    return {
        "aspect": aspect,
        "mean_lum": mean_lum,
        "std_lum": std_lum,
        "saturation": sat,
        "sharp_var": sharp_var,
        "clip_hi": clip_hi,
        "clip_lo": clip_lo,
        "pixels": h * w,
    }


def _guess_category(metrics: dict[str, float], style_id: str) -> str:
    aspect = metrics["aspect"]
    sat = metrics["saturation"]
    std_lum = metrics["std_lum"]

    if aspect > 1.35:
        return "landscape"
    if aspect < 0.72:
        return "portrait"
    if 0.72 <= aspect <= 0.95 and sat > 0.35 and std_lum > 0.14:
        return "selfie"
    if sat > 0.42 and std_lum > 0.16:
        return "lifestyle"
    if "sport" in style_id:
        return "sport"
    if std_lum < 0.09 and sat < 0.2:
        return "detail"
    return "lifestyle"


def _metrics_to_scores(metrics: dict[str, float]) -> dict[str, int]:
    sharp_var = metrics["sharp_var"]
    # Calibrage empirique sur vignettes 512px
    sharpness = _clamp_score((sharp_var - 8.0) * 2.8 + 52)
    if sharp_var < 12:
        sharpness = min(sharpness, 48)

    mean_lum = metrics["mean_lum"]
    clip = metrics["clip_hi"] + metrics["clip_lo"]
    exposure = _clamp_score(100 - abs(mean_lum - 0.48) * 140 - clip * 120)

    composition = _clamp_score(55 + (1.0 - abs(metrics["aspect"] - 1.0)) * 22 + metrics["std_lum"] * 80)

    aesthetic = _clamp_score(
        50 + metrics["saturation"] * 90 + metrics["std_lum"] * 60 - clip * 40
    )

    naturalness = _clamp_score(72 + metrics["std_lum"] * 40 - clip * 30)

    overall = _clamp_score(
        sharpness * 0.22
        + exposure * 0.18
        + composition * 0.28
        + aesthetic * 0.22
        + naturalness * 0.10
    )

    return {
        "sharpness": sharpness,
        "exposure": exposure,
        "composition": composition,
        "aesthetic": aesthetic,
        "naturalness": naturalness,
        "overall": overall,
    }


def _reason_fr(scores: dict[str, int], metrics: dict[str, float], reject: bool) -> str:
    if reject:
        if scores["sharpness"] < 42:
            return "Flou — netteté insuffisante pour l'édito"
        if scores["exposure"] < 40:
            return "Exposition hors plage éditoriale"
        return "Qualité en dessous du seuil feed premium"
    parts: list[str] = []
    if scores["sharpness"] >= 78:
        parts.append("netteté soignée")
    if scores["exposure"] >= 75:
        parts.append("lumière équilibrée")
    if scores["aesthetic"] >= 72:
        parts.append("palette cohérente")
    if metrics["aspect"] > 1.2:
        parts.append("cadrage paysage")
    elif metrics["aspect"] < 0.9:
        parts.append("portrait éditorial")
    return " · ".join(parts) if parts else "Photo retenue — rendu harmonieux"


def score_image_locally(
    image_bytes: bytes,
    index: int = 0,
    style_id: str = "natural_editorial",
    artistic_direction: str = "",
) -> dict[str, Any]:
    """Score + catégorie déterministes (remplace le mock aléatoire)."""
    digest = hashlib.sha256(image_bytes).hexdigest()
    seed = int(digest[:6], 16) + index

    with Image.open(io.BytesIO(image_bytes)) as img:
        rgb = img.convert("RGB")
        rgb.thumbnail((512, 512), Image.Resampling.LANCZOS)
        arr = np.asarray(rgb, dtype=np.float32) / 255.0

    metrics = _analyze_rgb(arr)
    scores = _metrics_to_scores(metrics)

    # Légère variation déterministe pour éviter feeds identiques sur lots similaires
    jitter = (seed % 7) - 3
    scores["overall"] = _clamp_score(scores["overall"] + jitter * 0.5)

    category = _guess_category(metrics, style_id)
    direction = (artistic_direction or "").lower()
    if any(w in direction for w in ("paysage", "landscape", "voyage", "travel")):
        category = "landscape"
    elif any(w in direction for w in ("portrait", "studio", "close")):
        category = "portrait"
    elif any(w in direction for w in ("animal", "chien", "chat", "dog", "cat")):
        category = "animal"

    reject = (
        scores["overall"] < 32
        or scores["sharpness"] < 30
        or (scores["exposure"] < 28 and metrics["clip_hi"] + metrics["clip_lo"] > 0.18)
    )

    reason = _reason_fr(scores, metrics, reject)

    return {
        **scores,
        "category": category if category in CATEGORIES else "lifestyle",
        "reject": reject,
        "reason": reason,
        "source": "local_vision",
    }
