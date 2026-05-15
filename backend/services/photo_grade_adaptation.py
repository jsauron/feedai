"""
Adaptation limitée — correction d'exposition uniquement.
L'identité du style (LUT + split toning) reste intacte.
"""

from __future__ import annotations

from dataclasses import replace

import numpy as np

from services.style_presets import StylePreset

# Plafonds sur les deltas d'adaptation (préservation du look)
_MAX_BRIGHTNESS = 0.10
_MAX_SHADOWS = 0.08
_MAX_HIGHLIGHTS = 0.08
_MAX_CONTRAST = 0.06


def _clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def _clamp_delta(delta: float, cap: float) -> float:
    return _clamp(delta, -cap, cap)


def adapt_preset_for_image(
    preset: StylePreset,
    traits: dict[str, float | str],
    *,
    category: str,
    style_id: str,
) -> StylePreset:
    """
    Adaptation limitée : exposition / contraste local seulement.
    Pas de modification saturation, warmth, grain, vignette.
    """
    _ = category, style_id
    lum = float(traits.get("mean_lum", 0.5))
    contrast = float(traits.get("contrast", 0.12))
    lum_p5 = float(traits.get("lum_p5", lum * 0.6))
    lum_p95 = float(traits.get("lum_p95", min(1.0, lum * 1.4)))
    dynamic_range = float(traits.get("dynamic_range", lum_p95 - lum_p5))

    brightness_d = 0.0
    contrast_d = 0.0
    shadows_d = 0.0
    highlights_d = 0.0

    if lum < 0.30:
        brightness_d = 0.05 + (0.30 - lum) * 0.35
        shadows_d = 0.05 + (0.30 - lum) * 0.15
    elif lum < 0.42:
        brightness_d = 0.025
        shadows_d = 0.04
    elif lum > 0.80:
        brightness_d = -0.05 - (lum - 0.80) * 0.22
        highlights_d = -0.08
    elif lum > 0.68:
        highlights_d = -0.05

    if lum_p5 < 0.06:
        shadows_d += 0.05 + (0.06 - lum_p5) * 0.6
        brightness_d += 0.02
    elif lum_p5 < 0.12:
        shadows_d += 0.03

    if lum_p95 > 0.94:
        highlights_d -= 0.05 + (lum_p95 - 0.94) * 0.8
        brightness_d -= 0.02
    elif lum_p95 > 0.88:
        highlights_d -= 0.03

    if contrast < 0.08:
        contrast_d = 0.08
    elif contrast < 0.11:
        contrast_d = 0.04
    elif contrast > 0.26:
        contrast_d = -0.05
    elif contrast > 0.20:
        contrast_d = -0.025

    if dynamic_range < 0.28:
        contrast_d += 0.05
        shadows_d += 0.02
    elif dynamic_range > 0.72:
        contrast_d -= 0.03
        highlights_d -= 0.015

    brightness_d = _clamp_delta(brightness_d, _MAX_BRIGHTNESS)
    shadows_d = _clamp_delta(shadows_d, _MAX_SHADOWS)
    highlights_d = _clamp_delta(highlights_d, _MAX_HIGHLIGHTS)
    contrast_d = _clamp_delta(contrast_d, _MAX_CONTRAST)

    return replace(
        preset,
        brightness=_clamp(preset.brightness + brightness_d, -0.28, 0.28),
        contrast=_clamp(preset.contrast + contrast_d, -0.12, 0.45),
        shadows=_clamp(preset.shadows + shadows_d, -0.4, 0.4),
        highlights=_clamp(preset.highlights + highlights_d, -0.5, 0.22),
    )


def apply_post_lut_exposure(arr: np.ndarray, traits: dict[str, float | str]) -> np.ndarray:
    """Correction tonale légère après LUT (pixels, pas le preset)."""
    from services.retouch_engine import _apply_adaptive_tone

    lum = float(traits.get("mean_lum", 0.5))
    strength = 1.0
    if lum < 0.32:
        strength = 1.12
    elif lum > 0.78:
        strength = 1.08
    return _apply_adaptive_tone(arr, traits, strength * 0.85)


def grade_strength_for_image(traits: dict[str, float | str]) -> float:
    """Intensité pipeline (1.35–1.75) — modérée pour éviter sur-traitement."""
    lum = float(traits.get("mean_lum", 0.5))
    contrast = float(traits.get("contrast", 0.12))
    dynamic_range = float(traits.get("dynamic_range", 0.45))
    lum_p5 = float(traits.get("lum_p5", 0.1))
    lum_p95 = float(traits.get("lum_p95", 0.9))

    strength = 1.55
    if lum < 0.35 or lum > 0.78:
        strength += 0.12
    if contrast < 0.10:
        strength += 0.08
    if contrast > 0.24:
        strength -= 0.08
    if dynamic_range < 0.32:
        strength += 0.06
    if lum_p5 < 0.08 or lum_p95 > 0.92:
        strength += 0.05
    return _clamp(strength, 1.35, 1.75)
