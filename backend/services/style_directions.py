"""
Direction artistique intégrée par preset — l'utilisateur ne saisit rien.
Miroir de feedai/constants/styles.ts (champ artisticDirection).
"""

from __future__ import annotations

from services.style_presets import DEFAULT_STYLE_ID

STYLE_ARTISTIC_DIRECTIONS: dict[str, str] = {
    "soft_luxury": (
        "Luxe doux : tons crème et doré, lumière enveloppante, peau lumineuse, "
        "grain très fin type campagne parfum."
    ),
    "clean_girl": (
        "Clean girl : peau fraîche, lumière naturelle flatteuse, palette neutre aérée, "
        "zéro artifice."
    ),
    "sport_minimal": (
        "Sport dynamique : contraste punchy, couleurs fidèles et saturées, "
        "énergie magazine fitness."
    ),
    "summer_europe": (
        "Méditerranée ensoleillée : bleus chauds, peau dorée, saturation généreuse, "
        "mood vacances Côte d'Azur."
    ),
    "cinematic": (
        "Cinéma contemporain : teal et orange, ombres profondes, rolloff des hautes lumières, "
        "grain 35 mm discret."
    ),
    "warm_vintage": (
        "Vintage chaleureux : fade doux, grain argentique léger, nostalgie album années 70."
    ),
    "retro_instant": (
        "Instantané rétro : Polaroid et appareil jetable, flash frontal doux, teintes "
        "légèrement jaunes-vertes, grain visible, noirs relevés, coins adoucis, mood Y2K et été 98."
    ),
    "minimal_parisian": (
        "Paris éditorial : mix N&B sur portraits, beige et gris sur lifestyle, respiration Kinfolk."
    ),
    "editorial_bw": (
        "Mix N&B éditorial : portraits et détails en noir et blanc, paysages colorés si la lumière est forte."
    ),
    "fashion_editorial": (
        "Mode magazine : désaturation contrôlée, lumière studio, look Vogue et campagne luxe."
    ),
    "moody": (
        "Atmosphère sombre : contrastes dramatiques, ombres marquées, palette froide et introspective."
    ),
    "natural_editorial": (
        "Édito naturel : couleurs vraies, lumière magazine sans filtre lourd, authenticité premium."
    ),
}


def get_artistic_direction_for_style(style_id: str) -> str:
    return STYLE_ARTISTIC_DIRECTIONS.get(
        style_id, STYLE_ARTISTIC_DIRECTIONS[DEFAULT_STYLE_ID]
    )


def resolve_artistic_direction(style_id: str, _user_direction: str = "") -> str:
    """Brief DA effectif — toujours dérivé du preset (pas de saisie utilisateur)."""
    return get_artistic_direction_for_style(style_id)
