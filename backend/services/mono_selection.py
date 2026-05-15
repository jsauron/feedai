"""
Sélection intelligente du noir & blanc — mix éditorial (Vogue, Kinfolk, feeds premium).

Règle produit : le N&B ponctue le feed, il ne remplace pas la couleur partout.
Référence : alternance couleur / monochrome sur une grille, sauf brief « 100 % N&B ».
"""

from __future__ import annotations

import io
import re
from typing import Any

import numpy as np
from PIL import Image

# Styles où un mix N&B sélectif est autorisé (presets éditoriaux)
MONO_MIX_STYLE_IDS = frozenset(
    {
        "editorial_bw",
        "minimal_parisian",
        "moody",
        "fashion_editorial",
        "natural_editorial",
    }
)

# Presets couleur : jamais de N&B sélectif (sauf brief « 100 % N&B » explicite)
COLOR_FORWARD_STYLE_IDS = frozenset(
    {
        "soft_luxury",
        "clean_girl",
        "sport_minimal",
        "summer_europe",
        "cinematic",
        "warm_vintage",
        "retro_instant",
    }
)

_FORCE_ALL_MONO = re.compile(
    r"tout\s+en\s+noir|100\s*%\s*(noir|monochrome|n\s*&\s*b)|"
    r"uniquement\s+(noir|monochrome)|only\s+black\s+and\s+white|full\s+mono",
    re.IGNORECASE,
)

_PREFER_MONO = re.compile(
    r"noir\s*et\s*blanc|noir\s*&\s*blanc|n\s*&\s*b|\bmonochrome\b|"
    r"black\s+and\s+white|\bargentique\b|silver\s*gelatin",
    re.IGNORECASE,
)

_KEEP_COLOR = re.compile(
    r"tout\s+en\s+couleur|100\s*%\s*couleur|garder\s+la\s+couleur|keep\s+color|full\s+color",
    re.IGNORECASE,
)

# Seuils affinité N&B (0–1) par style
_MONO_THRESHOLDS: dict[str, float] = {
    "editorial_bw": 0.42,
    "minimal_parisian": 0.52,
    "moody": 0.48,
    "fashion_editorial": 0.58,
    "natural_editorial": 0.62,
}


def parse_mono_intent(artistic_direction: str) -> dict[str, bool]:
    text = (artistic_direction or "").strip()
    if not text:
        return {"force_all": False, "prefer_mix": False, "force_color": False}
    return {
        "force_all": bool(_FORCE_ALL_MONO.search(text)),
        "prefer_mix": bool(_PREFER_MONO.search(text)) and not _FORCE_ALL_MONO.search(text),
        "force_color": bool(_KEEP_COLOR.search(text)),
    }


def analyze_image_traits(image_bytes: bytes) -> dict[str, float | str]:
    """Métriques locales pour décider couleur vs N&B (sans OpenAI)."""
    with Image.open(io.BytesIO(image_bytes)) as img:
        rgb = img.convert("RGB")
        rgb.thumbnail((512, 512), Image.Resampling.LANCZOS)
        arr = np.asarray(rgb, dtype=np.float32) / 255.0

    h, w = arr.shape[:2]
    aspect = w / max(h, 1)
    gray = np.mean(arr, axis=2)
    mean_lum = float(np.mean(gray))
    contrast = float(np.std(gray))
    chroma = arr - gray[..., np.newaxis]
    saturation = float(np.mean(np.max(np.abs(chroma), axis=2)))

    category = "lifestyle"
    if aspect > 1.35:
        category = "landscape"
    elif aspect < 0.78:
        category = "portrait"
    elif 0.78 <= aspect <= 0.95 and saturation > 0.28:
        category = "selfie"
    if saturation < 0.12 and contrast > 0.14:
        category = "detail"

    lum_p5 = float(np.percentile(gray, 5))
    lum_p95 = float(np.percentile(gray, 95))
    dynamic_range = lum_p95 - lum_p5

    mid_mask = (gray >= 0.22) & (gray <= 0.78)
    if np.any(mid_mask):
        warmth_bias = float(
            np.mean(arr[..., 0][mid_mask]) - np.mean(arr[..., 2][mid_mask])
        )
    else:
        warmth_bias = 0.0

    return {
        "aspect": aspect,
        "mean_lum": mean_lum,
        "contrast": contrast,
        "saturation": saturation,
        "category": category,
        "lum_p5": lum_p5,
        "lum_p95": lum_p95,
        "dynamic_range": dynamic_range,
        "warmth_bias": warmth_bias,
    }


def _mono_affinity(
    traits: dict[str, float | str],
    category: str,
    style_id: str,
) -> float:
    """Score 0–1 : aptitude N&B éditorial (plus haut = candidat N&B)."""
    sat = float(traits["saturation"])
    contrast = float(traits["contrast"])
    lum = float(traits["mean_lum"])
    cat = (category or str(traits.get("category", "lifestyle"))).lower()

    score = 0.32

    if cat in ("portrait", "selfie", "detail"):
        score += 0.22
    elif cat == "landscape":
        score += 0.08 if sat < 0.22 else -0.12
    elif cat == "animal":
        score -= 0.45
    elif cat == "sport":
        score -= 0.35
    elif cat == "lifestyle":
        score += 0.06

    if contrast >= 0.11:
        score += min(0.22, contrast * 1.4)
    if sat < 0.18:
        score += 0.2
    elif sat < 0.26:
        score += 0.1
    elif sat > 0.34:
        score -= 0.35
    elif sat > 0.28:
        score -= 0.18

    if lum < 0.12 or lum > 0.92:
        score -= 0.08

    if style_id == "editorial_bw":
        score += 0.06
    if style_id == "minimal_parisian":
        score -= 0.04

    return max(0.0, min(1.0, score))


def should_apply_monochrome(
    image_bytes: bytes,
    style_id: str,
    artistic_direction: str = "",
    category: str = "lifestyle",
    hints: dict[str, Any] | None = None,
) -> bool:
    """
    True = appliquer le pipeline N&B éditorial sur cette photo uniquement.
    """
    intent = parse_mono_intent(artistic_direction)
    if hints:
        if hints.get("force_monochrome") or hints.get("force_all"):
            return True
        if hints.get("force_color"):
            return False

    if intent["force_color"]:
        return False
    if intent["force_all"]:
        return True

    traits = analyze_image_traits(image_bytes)
    cat = category if category and category != "lifestyle" else str(traits["category"])

    if style_id in COLOR_FORWARD_STYLE_IDS:
        return False

    mix_from_direction = intent["prefer_mix"] and style_id in MONO_MIX_STYLE_IDS
    if style_id not in MONO_MIX_STYLE_IDS and not mix_from_direction:
        return False

    threshold = _MONO_THRESHOLDS.get(style_id, 0.5)
    affinity = _mono_affinity(traits, cat, style_id)
    return affinity >= threshold
