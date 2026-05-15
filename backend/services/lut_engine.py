"""
LUT 3D générées depuis le preset adapté — look plus « pro » que des deltas linéaires seuls.
"""

from __future__ import annotations

import numpy as np

from services.style_presets import StylePreset

LUT_SIZE = 17


def build_lut_from_preset(
    preset: StylePreset,
    strength: float,
    *,
    size: int = LUT_SIZE,
    style_id: str = "natural_editorial",
) -> np.ndarray:
    """Échantillonne la pipeline couleur + split toning sur une grille RGB."""
    from services.lut_files import build_lut_from_style_pipeline

    return build_lut_from_style_pipeline(style_id, preset, strength, size=size)


def apply_3d_lut(arr: np.ndarray, lut: np.ndarray) -> np.ndarray:
    """Trilinear sur LUT (arr et lut en 0–1, shape H×W×3 et S×S×S×3)."""
    h, w, _ = arr.shape
    size = lut.shape[0]
    scale = float(size - 1)

    flat = arr.reshape(-1, 3)
    r = np.clip(flat[:, 0], 0.0, 1.0) * scale
    g = np.clip(flat[:, 1], 0.0, 1.0) * scale
    b = np.clip(flat[:, 2], 0.0, 1.0) * scale

    r0 = np.floor(r).astype(np.int32)
    g0 = np.floor(g).astype(np.int32)
    b0 = np.floor(b).astype(np.int32)
    r1 = np.minimum(r0 + 1, size - 1)
    g1 = np.minimum(g0 + 1, size - 1)
    b1 = np.minimum(b0 + 1, size - 1)

    fr = (r - r0).astype(np.float32)
    fg = (g - g0).astype(np.float32)
    fb = (b - b0).astype(np.float32)

    c000 = lut[r0, g0, b0]
    c100 = lut[r1, g0, b0]
    c010 = lut[r0, g1, b0]
    c110 = lut[r1, g1, b0]
    c001 = lut[r0, g0, b1]
    c101 = lut[r1, g0, b1]
    c011 = lut[r0, g1, b1]
    c111 = lut[r1, g1, b1]

    c00 = c000 * (1 - fr)[:, None] + c100 * fr[:, None]
    c01 = c001 * (1 - fr)[:, None] + c101 * fr[:, None]
    c10 = c010 * (1 - fr)[:, None] + c110 * fr[:, None]
    c11 = c011 * (1 - fr)[:, None] + c111 * fr[:, None]

    c0 = c00 * (1 - fg)[:, None] + c10 * fg[:, None]
    c1 = c01 * (1 - fg)[:, None] + c11 * fg[:, None]

    mapped = c0 * (1 - fb)[:, None] + c1 * fb[:, None]
    return mapped.reshape(h, w, 3)


def blend_images(
    original: np.ndarray,
    graded: np.ndarray,
    amount: float,
) -> np.ndarray:
    """amount 0 = original, 1 = graded entier."""
    t = float(np.clip(amount, 0.0, 1.0))
    if t <= 0.0:
        return original.copy()
    if t >= 1.0:
        return graded.copy()
    return np.clip(original * (1.0 - t) + graded * t, 0.0, 1.0)


def grade_blend_amount(
    user_intensity: float,
    traits: dict[str, float | str],
) -> float:
    """
    Intensité de mélange original → grade (aperçu = export).
    Curseur 35 %–100 % avec léger bonus si photo très sous/sur exposée.
    """
    u = float(np.clip(user_intensity, 0.35, 1.0))
    linear = 0.48 + (u - 0.35) * (0.98 - 0.48) / (1.0 - 0.35)
    lum = float(traits.get("mean_lum", 0.5))
    if lum < 0.32 or lum > 0.78:
        linear = min(1.0, linear + 0.05)
    return float(np.clip(linear, 0.35, 1.0))


def preview_grade_amount(user_intensity: float) -> float:
    """Alias — même courbe que l'export."""
    return grade_blend_amount(user_intensity, {})


def effective_grade_amount(
    user_intensity: float,
    traits: dict[str, float | str],
) -> float:
    """Alias — pipeline unifié."""
    return grade_blend_amount(user_intensity, traits)
