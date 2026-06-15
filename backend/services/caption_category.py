"""Catégories de voix des légendes Instagram (indépendantes du format court/mood/story)."""

from __future__ import annotations

VALID_CATEGORIES = frozenset(
    {"minimal", "ambiance", "poetic", "decale", "travel", "intimate", "quote"}
)

DEFAULT_CATEGORY = "ambiance"


def normalize_category(category: str | None) -> str:
    c = (category or DEFAULT_CATEGORY).strip().lower()
    return c if c in VALID_CATEGORIES else DEFAULT_CATEGORY


def category_system_addon(category: str) -> str:
    c = normalize_category(category)
    addons = {
        "minimal": (
            "\nVOIX MINIMAL : phrases très courtes, silences assumés, pas de métaphore forcée, "
            "ton calme et premium. Préfère 0 emoji sur les 3 propositions."
        ),
        "ambiance": (
            "\nVOIX AMBIANCE : sensation du moment, lumière, humeur — naturel et sobre."
        ),
        "poetic": (
            "\nVOIX POÉTIQUE : image évocatrice, métaphore légère, jamais ampoulé ni cliché."
        ),
        "decale": (
            "\nVOIX DÉCALÉ : trait d'humour sec, observation malicieuse ou punchline légère — "
            "jamais blague lourde ni emoji rigolo en rafale."
        ),
        "travel": (
            "\nVOIX VOYAGE : ancrage lieu / trip sans guide touristique, mood carnet de route."
        ),
        "intimate": (
            "\nVOIX INTIME : diary, proximité, 1re personne possible, émotion douce sans pathos."
        ),
        "quote": (
            "\nVOIX CITATION : phrase courte façon proverbe, aphorisme ou référence pop originale. "
            "N'utilise jamais de paroles de chanson protégées ni de citation attribuée récente."
        ),
    }
    return addons[c]


def category_user_hint(category: str) -> str:
    c = normalize_category(category)
    hints = {
        "minimal": "Voix minimaliste et épurée.",
        "ambiance": "Voix ambiance du moment.",
        "poetic": "Voix poétique légère.",
        "decale": "Voix décalée et esprit fin.",
        "travel": "Voix voyage / carnet de route.",
        "intimate": "Voix intime et personnelle.",
        "quote": "Voix citation courte / référence pop originale.",
    }
    return hints.get(c, hints["ambiance"])


def emoji_target_for_category(category: str) -> tuple[int, int]:
    """(minimum, cible) d'emojis sur 3 légendes — appliqué par caption_emoji."""
    c = normalize_category(category)
    if c in ("minimal", "quote"):
        return 0, 0
    if c == "decale":
        return 0, 1
    return 1, 2
