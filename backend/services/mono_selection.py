"""
Sélection intelligente du noir & blanc — mix éditorial (Vogue, Kinfolk, feeds premium).

Règle produit : le N&B ponctue le feed, il ne remplace pas la couleur partout.
Les briefs intégrés aux presets ne déclenchent pas le N&B (uniquement saisie utilisateur explicite).
"""

from __future__ import annotations

import io
import re
from typing import Any

import numpy as np
from PIL import Image

from services.style_migration import resolve_style_id

# Styles où un mix N&B sélectif est autorisé
MONO_MIX_STYLE_IDS = frozenset(
    {
        "editorial_bw",
        "minimal_parisian",
        "moody",
        "natural_editorial",
    }
)

# Presets couleur : jamais de N&B sélectif (sauf brief utilisateur « 100 % N&B »)
COLOR_FORWARD_STYLE_IDS = frozenset(
    {
        "soft_luxury",
        "sport_minimal",
        "summer_europe",
        "cinematic",
        "retro_instant",
    }
)

_FORCE_ALL_MONO = re.compile(
    r"tout\s+en\s+noir|100\s*%\s*(noir|monochrome|n\s*&\s*b)|"
    r"uniquement\s+(noir|monochrome)|only\s+black\s+and\s+white|full\s+mono",
    re.IGNORECASE,
)

_PREFER_MONO = re.compile(
    r"noir\s+et\s+blanc|noir\s*&\s*blanc|\bmonochrome\b|"
    r"black\s+and\s+white|\bargentique\b|silver\s*gelatin",
    re.IGNORECASE,
)

_KEEP_COLOR = re.compile(
    r"tout\s+en\s+couleur|100\s*%\s*couleur|garder\s+la\s+couleur|keep\s+color|full\s+color",
    re.IGNORECASE,
)


def parse_mono_intent(artistic_direction: str) -> dict[str, bool]:
    """Intent N&B — uniquement à partir d’un brief utilisateur explicite."""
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
    aspect = w / max(h,  1)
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

    score = 0.28

    if cat in ("portrait", "selfie"):
        score += 0.2
    elif cat == "detail":
        score += 0.14
    elif cat == "landscape":
        score += 0.04 if sat < 0.2 else -0.18
    elif cat == "animal":
        score -= 0.5
    elif cat == "sport":
        score -= 0.4
    elif cat == "lifestyle":
        score += 0.02

    if contrast >= 0.11:
        score += min(0.18, contrast * 1.2)
    if sat < 0.18:
        score += 0.16
    elif sat < 0.26:
        score += 0.08
    elif sat > 0.34:
        score -= 0.38
    elif sat > 0.28:
        score -= 0.2

    if lum < 0.12 or lum > 0.92:
        score -= 0.08

    if style_id == "editorial_bw":
        score += 0.05
    elif style_id == "minimal_parisian":
        score -= 0.06

    return max(0.0, min(1.0, score))


def _style_mono_decision(
    style_id: str,
    category: str,
    affinity: float,
    *,
    prefer_mix_from_user: bool,
) -> bool:
    """Politique par style — garantit un vrai mix couleur / N&B."""
    cat = category.lower()

    if style_id == "minimal_parisian":
        # Paris : N&B surtout portraits / selfies ; lifestyle & paysages restent couleur
        if cat in ("landscape", "animal", "sport"):
            return False
        if cat == "lifestyle":
            return affinity >= 0.72
        if cat in ("portrait", "selfie"):
            return affinity >= 0.58
        if cat == "detail":
            return affinity >= 0.56
        return False

    if style_id == "editorial_bw":
        if cat in ("animal", "sport"):
            return False
        if cat == "landscape":
            return affinity >= 0.58
        if cat in ("portrait", "selfie", "detail"):
            return affinity >= 0.48
        return affinity >= 0.55

    if style_id == "moody":
        if cat in ("animal", "sport"):
            return False
        return affinity >= 0.5

    if style_id == "natural_editorial":
        if cat in ("landscape", "animal", "sport"):
            return False
        return affinity >= 0.64

    if prefer_mix_from_user:
        return affinity >= 0.52

    return affinity >= 0.55


def should_apply_monochrome(
    image_bytes: bytes,
    style_id: str,
    artistic_direction: str = "",
    category: str = "lifestyle",
    hints: dict[str, Any] | None = None,
    *,
    user_artistic_direction: str | None = None,
) -> bool:
    """
    True = appliquer le pipeline N&B éditorial sur cette photo uniquement.

    ``artistic_direction`` : brief preset (ignoré pour le mix N&B).
    ``user_artistic_direction`` : saisie utilisateur optionnelle (sinon ``artistic_direction`` si fourni seul).
    """
    style_id = resolve_style_id(style_id)
    user_brief = (
        user_artistic_direction
        if user_artistic_direction is not None
        else artistic_direction
    )
    intent = parse_mono_intent(user_brief)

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

    if style_id not in MONO_MIX_STYLE_IDS:
        return False

    affinity = _mono_affinity(traits, cat, style_id)
    return _style_mono_decision(
        style_id,
        cat,
        affinity,
        prefer_mix_from_user=intent["prefer_mix"],
    )
