"""Migration des anciens style_id vers les presets actuels."""

from __future__ import annotations

LEGACY_STYLE_ID_MAP: dict[str, str] = {
    "clean_girl": "soft_luxury",
    "warm_vintage": "retro_instant",
    "fashion_editorial": "editorial_bw",
}


def resolve_style_id(style_id: str) -> str:
    return LEGACY_STYLE_ID_MAP.get(style_id, style_id)
