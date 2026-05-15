"""
Split toning par style — identité couleur lisible (ombres / hautes lumières).
Appliqué avant bake LUT et en post si besoin.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from services.style_presets import DEFAULT_STYLE_ID


@dataclass(frozen=True)
class SplitToneProfile:
    """Teinte ombres / hautes lumières en deltas RGB (0–1)."""

    shadow_r: float = 0.0
    shadow_g: float = 0.0
    shadow_b: float = 0.0
    shadow_amt: float = 0.0
    highlight_r: float = 0.0
    highlight_g: float = 0.0
    highlight_b: float = 0.0
    highlight_amt: float = 0.0
    mid_sat: float = 0.0


STYLE_SPLIT_TONES: dict[str, SplitToneProfile] = {
    "soft_luxury": SplitToneProfile(
        shadow_r=0.04,
        shadow_g=0.02,
        shadow_b=-0.02,
        shadow_amt=0.55,
        highlight_r=0.05,
        highlight_g=0.04,
        highlight_b=-0.01,
        highlight_amt=0.45,
        mid_sat=-0.06,
    ),
    "clean_girl": SplitToneProfile(
        highlight_r=0.02,
        highlight_g=0.03,
        highlight_b=0.02,
        highlight_amt=0.35,
        mid_sat=-0.04,
    ),
    "sport_minimal": SplitToneProfile(
        shadow_b=0.03,
        shadow_amt=0.35,
        highlight_r=0.02,
        highlight_g=0.02,
        highlight_amt=0.3,
        mid_sat=0.05,
    ),
    "summer_europe": SplitToneProfile(
        shadow_r=0.02,
        shadow_g=0.01,
        shadow_amt=0.4,
        highlight_r=0.06,
        highlight_g=0.04,
        highlight_b=-0.02,
        highlight_amt=0.5,
        mid_sat=0.08,
    ),
    "cinematic": SplitToneProfile(
        shadow_r=-0.04,
        shadow_g=0.01,
        shadow_b=0.06,
        shadow_amt=0.65,
        highlight_r=0.05,
        highlight_g=0.03,
        highlight_b=-0.03,
        highlight_amt=0.5,
        mid_sat=-0.05,
    ),
    "warm_vintage": SplitToneProfile(
        shadow_r=0.03,
        shadow_g=0.01,
        shadow_b=-0.02,
        shadow_amt=0.5,
        highlight_r=0.05,
        highlight_g=0.03,
        highlight_amt=0.45,
        mid_sat=-0.1,
    ),
    "retro_instant": SplitToneProfile(
        shadow_r=0.02,
        shadow_g=0.03,
        shadow_b=0.01,
        shadow_amt=0.45,
        highlight_r=0.04,
        highlight_g=0.05,
        highlight_b=0.02,
        highlight_amt=0.4,
        mid_sat=0.04,
    ),
    "minimal_parisian": SplitToneProfile(
        shadow_b=0.02,
        shadow_amt=0.4,
        highlight_r=0.01,
        highlight_g=0.01,
        highlight_b=0.01,
        highlight_amt=0.25,
        mid_sat=-0.12,
    ),
    "editorial_bw": SplitToneProfile(
        shadow_b=0.02,
        shadow_amt=0.35,
        highlight_r=0.02,
        highlight_g=0.02,
        highlight_b=0.02,
        highlight_amt=0.3,
        mid_sat=-0.2,
    ),
    "fashion_editorial": SplitToneProfile(
        shadow_b=0.02,
        shadow_amt=0.4,
        highlight_r=0.02,
        highlight_g=0.02,
        highlight_amt=0.35,
        mid_sat=-0.14,
    ),
    "moody": SplitToneProfile(
        shadow_r=-0.02,
        shadow_g=0.01,
        shadow_b=0.05,
        shadow_amt=0.6,
        highlight_r=0.02,
        highlight_g=0.02,
        highlight_b=0.03,
        highlight_amt=0.35,
        mid_sat=-0.12,
    ),
    "natural_editorial": SplitToneProfile(
        shadow_r=0.01,
        shadow_g=0.01,
        shadow_amt=0.3,
        highlight_r=0.02,
        highlight_g=0.02,
        highlight_amt=0.3,
        mid_sat=-0.03,
    ),
}


def get_split_tone_profile(style_id: str) -> SplitToneProfile:
    return STYLE_SPLIT_TONES.get(style_id, STYLE_SPLIT_TONES[DEFAULT_STYLE_ID])


def apply_split_toning(arr: np.ndarray, style_id: str, strength: float = 1.0) -> np.ndarray:
    """Split toning sur image ou grille LUT (arr 0–1, H×W×3)."""
    profile = get_split_tone_profile(style_id)
    s = float(max(0.5, min(2.0, strength)))
    out = arr.astype(np.float32)
    lum = np.mean(out, axis=-1, keepdims=True)

    shadow_m = np.clip(1.0 - lum * 2.1, 0.0, 1.0)
    highlight_m = np.clip((lum - 0.48) * 2.0, 0.0, 1.0)
    mid_m = 1.0 - np.clip(np.abs(lum - 0.45) * 2.2, 0.0, 1.0)

    shadow_rgb = np.array(
        [profile.shadow_r, profile.shadow_g, profile.shadow_b],
        dtype=np.float32,
    )
    highlight_rgb = np.array(
        [profile.highlight_r, profile.highlight_g, profile.highlight_b],
        dtype=np.float32,
    )

    amt_s = profile.shadow_amt * s
    amt_h = profile.highlight_amt * s
    out = out + shadow_m * shadow_rgb * amt_s
    out = out + highlight_m * highlight_rgb * amt_h

    if abs(profile.mid_sat) > 0.01:
        gray = np.mean(out, axis=2, keepdims=True)
        sat_f = 1.0 + profile.mid_sat * mid_m * s
        out = gray + (out - gray) * np.clip(sat_f, 0.05, 1.35)

    return np.clip(out, 0.0, 1.0)
