"""
Presets de color grading — miroir de feedai/constants/styles.ts
Toute modification ici doit être répercutée dans le fichier TypeScript (et inversement).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict


@dataclass(frozen=True)
class StylePreset:
    """Deltas relatifs (-1 … 1) sauf grain/fade/vignette (0 … 1)."""

    brightness: float
    contrast: float
    saturation: float
    warmth: float
    highlights: float
    shadows: float
    grain: float
    teal_orange: bool = False
    fade: float = 0.0
    monochrome: bool = False
    vignette: float = 0.0


STYLE_PRESETS: Dict[str, StylePreset] = {
    "soft_luxury": StylePreset(
        brightness=0.05,
        contrast=0.1,
        saturation=-0.15,
        warmth=0.2,
        highlights=-0.1,
        shadows=0.05,
        grain=0.02,
    ),
    "clean_girl": StylePreset(
        brightness=0.1,
        contrast=0.05,
        saturation=-0.1,
        warmth=0.1,
        highlights=-0.05,
        shadows=0.0,
        grain=0.0,
    ),
    "sport_minimal": StylePreset(
        brightness=0.0,
        contrast=0.25,
        saturation=0.15,
        warmth=-0.05,
        highlights=-0.15,
        shadows=-0.1,
        grain=0.01,
    ),
    "summer_europe": StylePreset(
        brightness=0.08,
        contrast=0.05,
        saturation=0.2,
        warmth=0.25,
        highlights=-0.05,
        shadows=0.1,
        grain=0.01,
    ),
    "cinematic": StylePreset(
        brightness=-0.05,
        contrast=0.2,
        saturation=-0.05,
        warmth=0.1,
        highlights=-0.2,
        shadows=-0.15,
        grain=0.03,
        teal_orange=True,
    ),
    "warm_vintage": StylePreset(
        brightness=0.0,
        contrast=-0.1,
        saturation=-0.2,
        warmth=0.3,
        highlights=-0.1,
        shadows=0.15,
        grain=0.06,
        fade=0.1,
    ),
    "retro_instant": StylePreset(
        brightness=0.08,
        contrast=-0.04,
        saturation=0.06,
        warmth=0.24,
        highlights=-0.16,
        shadows=0.2,
        grain=0.09,
        fade=0.17,
        vignette=0.12,
    ),
    "minimal_parisian": StylePreset(
        brightness=0.03,
        contrast=0.2,
        saturation=-0.28,
        warmth=0.0,
        highlights=-0.06,
        shadows=0.1,
        grain=0.03,
        monochrome=False,
        vignette=0.1,
    ),
    "editorial_bw": StylePreset(
        brightness=0.02,
        contrast=0.24,
        saturation=-0.12,
        warmth=0.0,
        highlights=-0.1,
        shadows=0.12,
        grain=0.04,
        monochrome=False,
        vignette=0.14,
    ),
    "fashion_editorial": StylePreset(
        brightness=0.04,
        contrast=0.18,
        saturation=-0.25,
        warmth=0.05,
        highlights=-0.12,
        shadows=0.06,
        grain=0.02,
        vignette=0.06,
    ),
    "moody": StylePreset(
        brightness=-0.15,
        contrast=0.3,
        saturation=-0.1,
        warmth=-0.1,
        highlights=-0.25,
        shadows=-0.2,
        grain=0.04,
        vignette=0.08,
    ),
    "natural_editorial": StylePreset(
        brightness=0.02,
        contrast=0.1,
        saturation=0.05,
        warmth=0.05,
        highlights=-0.08,
        shadows=0.03,
        grain=0.01,
    ),
}

DEFAULT_STYLE_ID = "natural_editorial"


def get_style_preset(style_id: str) -> StylePreset:
    return STYLE_PRESETS.get(style_id, STYLE_PRESETS[DEFAULT_STYLE_ID])
