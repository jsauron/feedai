"""
Direction artistique intégrée par preset — l'utilisateur ne saisit rien.
Miroir de feedai/constants/styles.ts (champ artisticDirection).
"""

from __future__ import annotations

from services.style_migration import resolve_style_id
from services.style_presets import DEFAULT_STYLE_ID

STYLE_ARTISTIC_DIRECTIONS: dict[str, str] = {
    "no_style": "",
    "natural_editorial": (
        "Édito naturel : couleurs vraies, lumière magazine sans filtre lourd, authenticité premium."
    ),
    "soft_luxury": (
        "Luxe doux : tons crème et doré, lumière enveloppante, hautes lumières "
        "soyeuses, grain fin type campagne parfum."
    ),
    "summer_europe": (
        "Méditerranée ensoleillée : bleus chauds, lumière dorée, saturation généreuse, "
        "mood vacances Côte d'Azur."
    ),
    "sport_minimal": (
        "Sport dynamique : contraste punchy, couleurs fidèles et saturées, "
        "énergie magazine fitness."
    ),
    "cinematic": (
        "Cinéma contemporain : teal et orange, ombres profondes, rolloff des hautes lumières, "
        "grain 35 mm discret."
    ),
    "retro_instant": (
        "Instantané rétro : Polaroid et argentique chaud, flash doux, grain visible, "
        "noirs relevés, mood été 98."
    ),
    "minimal_parisian": (
        "Paris éditorial Kinfolk : portraits en noir et blanc, lifestyle et paysages "
        "en couleur désaturée beige."
    ),
    "editorial_bw": (
        "Édito magazine : portraits et détails souvent en noir et blanc, paysages colorés "
        "si la lumière est forte."
    ),
    "moody": (
        "Atmosphère sombre : contrastes dramatiques, ombres marquées, palette froide "
        "et introspective."
    ),
}


def get_artistic_direction_for_style(style_id: str) -> str:
    resolved = resolve_style_id(style_id)
    if resolved == "no_style":
        return ""
    return STYLE_ARTISTIC_DIRECTIONS.get(
        resolved, STYLE_ARTISTIC_DIRECTIONS[DEFAULT_STYLE_ID]
    )


def resolve_artistic_direction(style_id: str, _user_direction: str = "") -> str:
    """Brief DA effectif — toujours dérivé du preset (pas de saisie utilisateur)."""
    return get_artistic_direction_for_style(style_id)
