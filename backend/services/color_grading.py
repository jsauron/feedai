# RÈGLE ÉTHIQUE FONDAMENTALE :
# Ce service traite UNIQUEMENT la lumière, les couleurs et l'ambiance.
# Toute modification du corps ou du visage est strictement interdite.

from __future__ import annotations

import hashlib
import io
import os
import random
from typing import Any

from PIL import Image, ImageEnhance

CATEGORIES = ("portrait", "landscape", "lifestyle", "sport", "detail", "selfie")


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


async def score_image(image_bytes: bytes, index: int) -> dict[str, Any]:
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        return _mock_scores(image_bytes, index)

    from services.usage_limits import try_acquire_openai_slot

    if not try_acquire_openai_slot():
        return _mock_scores(image_bytes, index)

    try:
        from services.ai_scorer import score_with_openai

        return await score_with_openai(image_bytes)
    except Exception:
        return _mock_scores(image_bytes, index)


def apply_color_grading(image_bytes: bytes, style_id: str) -> bytes:
    """Ajustements globaux uniquement (luminosité / contraste / saturation)."""
    presets: dict[str, tuple[float, float, float]] = {
        "soft_luxury": (1.05, 1.1, 0.85),
        "clean_girl": (1.1, 1.05, 0.9),
        "sport_minimal": (1.0, 1.25, 1.15),
        "summer_europe": (1.08, 1.05, 1.2),
        "cinematic": (0.95, 1.2, 0.95),
        "warm_vintage": (1.0, 0.9, 0.8),
        "minimal_parisian": (1.05, 1.15, 0.1),
        "moody": (0.85, 1.3, 0.9),
        "natural_editorial": (1.02, 1.1, 1.05),
    }
    brightness, contrast, saturation = presets.get(style_id, (1.0, 1.05, 1.0))

    with Image.open(io.BytesIO(image_bytes)) as img:
        rgb = img.convert("RGB")
        rgb = ImageEnhance.Brightness(rgb).enhance(brightness)
        rgb = ImageEnhance.Contrast(rgb).enhance(contrast)
        rgb = ImageEnhance.Color(rgb).enhance(saturation)
        out = io.BytesIO()
        rgb.save(out, format="JPEG", quality=90)
        return out.getvalue()
