"""
Directeur artistique local — profils édito / magazine / star Instagram.
Affine les presets avant retouche (sans OpenAI).
"""

from __future__ import annotations

import re
from dataclasses import replace

from services.style_presets import StylePreset

# Profils métier
_PROFILES: dict[str, dict[str, float]] = {
    "editorial_magazine": {
        "contrast": 0.05,
        "shadows": 0.04,
        "highlights": -0.03,
        "grain": 0.015,
        "vignette": 0.04,
    },
    "fashion_campaign": {
        "contrast": 0.06,
        "saturation": -0.04,
        "highlights": -0.05,
        "shadows": 0.05,
        "grain": 0.01,
    },
    "celebrity_social": {
        "brightness": 0.03,
        "contrast": 0.04,
        "highlights": -0.04,
        "warmth": 0.03,
        "vignette": 0.06,
    },
    "luxury_lifestyle": {
        "saturation": -0.06,
        "warmth": 0.05,
        "highlights": -0.06,
        "fade": 0.02,
    },
    "documentary_bw": {
        "contrast": 0.08,
        "grain": 0.025,
        "vignette": 0.05,
    },
}

_STYLE_TO_PROFILE: dict[str, str] = {
    "editorial_bw": "documentary_bw",
    "minimal_parisian": "luxury_lifestyle",
    "fashion_editorial": "fashion_campaign",
    "soft_luxury": "luxury_lifestyle",
    "natural_editorial": "editorial_magazine",
    "cinematic": "fashion_campaign",
    "cinematic_warm": "celebrity_social",
    "teal_orange": "fashion_campaign",
    "summer_europe": "celebrity_social",
    "clean_girl": "celebrity_social",
    "sport_minimal": "fashion_campaign",
    "moody": "editorial_magazine",
    "warm_vintage": "luxury_lifestyle",
    "retro_instant": "luxury_lifestyle",
}

_DIRECTION_PROFILE_KEYWORDS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"vogue|magazine|édito|editorial|cover|couverture", re.I), "editorial_magazine"),
    (re.compile(r"campagne|campaign|runway|défilé|defile|haute\s*couture", re.I), "fashion_campaign"),
    (re.compile(r"star|celebrity|influenceur|influencer|red\s*carpet|tapis", re.I), "celebrity_social"),
    (re.compile(r"luxe|luxury|maison|chanel|dior|hermès|hermes", re.I), "luxury_lifestyle"),
    (re.compile(r"noir\s*et\s*blanc|monochrome|argentique|leica", re.I), "documentary_bw"),
]


def resolve_director_profile(
    style_id: str,
    artistic_direction: str = "",
    category: str = "lifestyle",
) -> str:
    from services.style_directions import resolve_artistic_direction

    direction = resolve_artistic_direction(style_id, artistic_direction)
    for pattern, profile in _DIRECTION_PROFILE_KEYWORDS:
        if pattern.search(direction):
            return profile

    if style_id in _STYLE_TO_PROFILE:
        return _STYLE_TO_PROFILE[style_id]

    cat = (category or "").lower()
    if cat in ("portrait", "selfie"):
        return "celebrity_social"
    if cat == "landscape":
        return "editorial_magazine"
    if cat in ("sport",):
        return "fashion_campaign"
    return "luxury_lifestyle"


def apply_art_direction(
    preset: StylePreset,
    style_id: str,
    artistic_direction: str = "",
    category: str = "lifestyle",
) -> StylePreset:
    """Applique le profil DA sur le preset (deltas bornés)."""
    profile_id = resolve_director_profile(style_id, artistic_direction, category)
    deltas = _PROFILES.get(profile_id, {})
    if not deltas:
        return preset

    # Deltas légers : l'adaptation par photo porte la variation visible.
    scale = 0.45
    return replace(
        preset,
        monochrome=False,
        brightness=preset.brightness + float(deltas.get("brightness", 0)) * scale,
        contrast=min(0.35, preset.contrast + float(deltas.get("contrast", 0)) * scale),
        saturation=preset.saturation + float(deltas.get("saturation", 0)) * scale,
        warmth=preset.warmth + float(deltas.get("warmth", 0)) * scale,
        highlights=preset.highlights + float(deltas.get("highlights", 0)) * scale,
        shadows=preset.shadows + float(deltas.get("shadows", 0)) * scale,
        grain=min(0.12, preset.grain + float(deltas.get("grain", 0)) * scale),
        vignette=min(0.25, preset.vignette + float(deltas.get("vignette", 0)) * scale),
        fade=min(0.2, preset.fade + float(deltas.get("fade", 0)) * scale),
    )
