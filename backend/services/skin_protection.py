"""
Protection des tons peau — limite les dérives orange/vert sur visage.
Uniquement colorimétrie globale (pas de retouche morphologique).
"""

from __future__ import annotations

import numpy as np


def _skin_mask(arr: np.ndarray) -> np.ndarray:
    """Masque doux 0–1 pour teintes peau (RGB 0–1)."""
    r = arr[..., 0]
    g = arr[..., 1]
    b = arr[..., 2]
    max_c = np.maximum(np.maximum(r, g), b)
    min_c = np.minimum(np.minimum(r, g), b)
    chroma = max_c - min_c

    hue_like = (r - g) / (chroma + 1e-6)
    skin = (
        (r > 0.18)
        & (r < 0.95)
        & (g > 0.12)
        & (b < 0.88)
        & (r > g * 0.98)
        & (g > b * 0.72)
        & (chroma > 0.04)
        & (chroma < 0.42)
        & (hue_like > 0.05)
        & (hue_like < 1.2)
    )
    return np.clip(skin.astype(np.float32), 0.0, 1.0)[..., np.newaxis]


def apply_skin_tone_protection(
    original: np.ndarray,
    graded: np.ndarray,
    *,
    strength: float = 0.55,
) -> np.ndarray:
    """
    Sur les zones peau, ramène partiellement vers l'original pour éviter
    orange/vert agressif tout en gardant l'exposition du grade.
    """
    t = float(np.clip(strength, 0.0, 0.85))
    if t <= 0.01:
        return graded

    try:
        mask = _skin_mask(graded)
    except Exception:
        return graded

    orig_lum = np.mean(original, axis=2, keepdims=True)
    graded_lum = np.mean(graded, axis=2, keepdims=True)
    lum_safe = np.clip(graded_lum, 1e-4, 1.0)
    color_ratio = graded / lum_safe
    restored = color_ratio * orig_lum
    restored = np.clip(restored, 0.0, 1.0)

    blend = mask * t
    return np.clip(graded * (1.0 - blend) + restored * blend, 0.0, 1.0)
