# RÈGLE ÉTHIQUE FONDAMENTALE :
# Ce service traite UNIQUEMENT la lumière, les couleurs et l'ambiance.
# Toute modification du corps ou du visage est strictement interdite.

from __future__ import annotations

import hashlib
import io
import logging
import os
import random
from typing import Any

import numpy as np
from PIL import Image

from services.style_presets import StylePreset, get_style_preset

logger = logging.getLogger("feedai.grading")

CATEGORIES = ("portrait", "landscape", "lifestyle", "sport", "detail", "selfie", "animal")


def _mock_scores(image_bytes: bytes, index: int) -> dict[str, Any]:
    digest = hashlib.sha256(image_bytes).hexdigest()
    seed = int(digest[:8], 16) + index
    rng = random.Random(seed)
    sharpness = rng.randint(55, 98)
    exposure = rng.randint(50, 95)
    composition = rng.randint(45, 96)
    aesthetic = rng.randint(50, 97)
    naturalness = rng.randint(55, 99)
    overall = int((sharpness + exposure + composition + aesthetic + naturalness) / 5)
    category = CATEGORIES[rng.randint(0, len(CATEGORIES) - 1)]
    reject = overall < 42 or sharpness < 40
    reason = "Qualité insuffisante" if reject else "Photo retenue"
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


async def score_image(
    image_bytes: bytes,
    index: int,
    style_id: str = "natural_editorial",
    artistic_direction: str = "",
) -> dict[str, Any]:
    log = logging.getLogger("feedai.scoring")
    from services.ai_router import AiTask, should_use_openai
    from services.local_vision import score_image_locally

    if should_use_openai(AiTask.SCORING):
        try:
            from services.ai_scorer import score_with_openai

            result = await score_with_openai(image_bytes, style_id, artistic_direction)
            result["source"] = "openai"
            log.info("photo %s: score OpenAI (overall=%s)", index, result.get("overall"))
            return result
        except Exception as exc:
            log.warning("photo %s: OpenAI échoué (%s) → scoring local", index, exc)

    result = score_image_locally(image_bytes, index, style_id, artistic_direction)
    log.info(
        "photo %s: score local DA (overall=%s, category=%s)",
        index,
        result.get("overall"),
        result.get("category"),
    )
    return result


def _tone_curve(arr: np.ndarray, shadows: float, highlights: float) -> np.ndarray:
    """Ombres / hautes lumières (deltas -1…1 du preset mobile)."""
    lum = np.mean(arr, axis=2, keepdims=True)
    shadow_mask = np.clip(1.0 - lum * 2.2, 0.0, 1.0)
    highlight_mask = np.clip((lum - 0.45) * 2.2, 0.0, 1.0)

    if shadows > 0:
        lift = shadows * shadow_mask * 0.14
        arr = np.clip(arr + lift, 0.0, 1.0)
    elif shadows < 0:
        arr = np.clip(arr * (1.0 + shadows * 0.35 * shadow_mask), 0.0, 1.0)

    if highlights < 0:
        arr = np.clip(arr * (1.0 + highlights * 0.45 * highlight_mask), 0.0, 1.0)
    elif highlights > 0:
        arr = np.clip(arr + highlights * highlight_mask * 0.08, 0.0, 1.0)

    return arr


def _teal_orange_grade(arr: np.ndarray) -> np.ndarray:
    """Look cinéma : ombres légèrement froides, tons chair chauds."""
    lum = np.mean(arr, axis=2)
    shadow_mask = np.clip(1.0 - lum * 1.8, 0.0, 1.0)
    mid_mask = np.clip(1.0 - np.abs(lum - 0.45) * 2.5, 0.0, 1.0)

    out = arr.copy()
    out[..., 2] = np.clip(out[..., 2] + shadow_mask * 0.06, 0.0, 1.0)
    out[..., 0] = np.clip(out[..., 0] + mid_mask * 0.05, 0.0, 1.0)
    out[..., 1] = np.clip(out[..., 1] + mid_mask * 0.02, 0.0, 1.0)
    return out


def _apply_preset(arr: np.ndarray, preset: StylePreset) -> np.ndarray:
    """Intensité visible tout en restant globale (lumière / couleur uniquement)."""
    strength = 1.55
    out = arr.astype(np.float32)

    out = np.clip(out + preset.brightness * 0.14 * strength, 0.0, 1.0)
    contrast = preset.contrast * strength
    out = np.clip((out - 0.5) * (1.0 + contrast) + 0.5, 0.0, 1.0)

    gray = np.mean(out, axis=2, keepdims=True)
    sat_factor = max(0.05, 1.0 + preset.saturation * strength)
    out = np.clip(gray + (out - gray) * sat_factor, 0.0, 1.0)

    out[..., 0] = np.clip(out[..., 0] + preset.warmth * 0.1 * strength, 0.0, 1.0)
    out[..., 2] = np.clip(out[..., 2] - preset.warmth * 0.08 * strength, 0.0, 1.0)

    out = _tone_curve(out, preset.shadows, preset.highlights)

    if preset.teal_orange:
        out = _teal_orange_grade(out)

    if preset.fade > 0.01:
        fade_lift = 0.08 + preset.fade * 0.14 * strength
        out = np.clip(out * (1.0 - preset.fade * 0.35 * strength) + fade_lift, 0.0, 1.0)

    if preset.grain > 0.005:
        noise = np.random.normal(0.0, preset.grain * 0.045 * strength, out.shape).astype(np.float32)
        out = np.clip(out + noise, 0.0, 1.0)

    return out


def apply_color_grading(
    image_bytes: bytes,
    style_id: str,
    artistic_direction: str = "",
    category: str = "lifestyle",
    grade_intensity: float = 0.85,
    *,
    preview_mode: bool = False,
) -> bytes:
    """Retouche globale — LUT par style + pipeline pro (retouch_engine)."""
    from services.retouch_engine import apply_professional_retouch

    return apply_professional_retouch(
        image_bytes,
        style_id,
        artistic_direction,
        category,
        grade_intensity=grade_intensity,
    )
