"""Répartition discrète d’emojis sur les 3 légendes proposées (pas une par ligne)."""

from __future__ import annotations

import re

_EMOJI_IN_TEXT = re.compile(
    "["
    "\U0001F300-\U0001FAFF"
    "\u2600-\u27bf"
    "\ufe0f"
    "]",
    flags=re.UNICODE,
)

_EMOJI_BY_CATEGORY: dict[str, list[str]] = {
    "portrait": ["✨", "🤍", "📸"],
    "selfie": ["😊", "✨", "📸"],
    "landscape": ["🌅", "🌊", "🏔️"],
    "lifestyle": ["☀️", "✨", "🌿"],
    "sport": ["💪", "⚡", "🏃"],
    "animal": ["🐾", "🤍", "✨"],
    "detail": ["✨", "🤍", "📷"],
}

_DEFAULT_EMOJIS = ["✨", "📸", "🌿", "☀️", "🤍"]


def has_emoji(text: str) -> bool:
    return bool(_EMOJI_IN_TEXT.search(text))


def pick_emoji(category: str, variant: int = 0) -> str:
    pool = _EMOJI_BY_CATEGORY.get((category or "lifestyle").lower(), _DEFAULT_EMOJIS)
    return pool[variant % len(pool)]


def ensure_caption_emoji(text: str, *, category: str = "lifestyle", variant: int = 0) -> str:
    line = text.strip()
    if not line or has_emoji(line):
        return line
    return f"{line} {pick_emoji(category, variant)}"


def _emoji_targets(count: int) -> tuple[int, int]:
    """(minimum, cible) de légendes avec emoji pour *count* propositions."""
    if count <= 0:
        return 0, 0
    minimum = max(1, (count + 2) // 3)  # au moins 1/3 (ex. 1 sur 3)
    target = min(count, max(minimum, (2 * count + 2) // 3))  # idéal ~2/3 (ex. 2 sur 3)
    return minimum, target


def ensure_captions_emoji(
    captions: list[str],
    *,
    category: str = "lifestyle",
    caption_category: str | None = None,
) -> list[str]:
    """
    Répartition d'emojis selon la voix (caption_category) ou défaut 1–2 / 3.
    ``category`` = type de photo (pool d'emojis).
    """
    if not captions:
        return captions

    result = [c.strip() for c in captions]
    if caption_category:
        from services.caption_category import emoji_target_for_category, normalize_category

        minimum, target = emoji_target_for_category(normalize_category(caption_category))
    else:
        minimum, target = _emoji_targets(len(result))
    current = sum(1 for line in result if line and has_emoji(line))

    if current >= target:
        return result

    want = max(minimum, target) - current
    without = [i for i, line in enumerate(result) if line and not has_emoji(line)]
    # Répartir sur les indices 0, 2, 1… pour varier les propositions
    order = sorted(without, key=lambda i: (0, 2, 1).index(i % 3))

    for idx in order:
        if want <= 0:
            break
        result[idx] = ensure_caption_emoji(result[idx], category=category, variant=idx)
        want -= 1

    return result
