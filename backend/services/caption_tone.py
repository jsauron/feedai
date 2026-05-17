"""Ton des légendes Instagram — short / mood / story."""

from __future__ import annotations

import re

VALID_TONES = frozenset({"short", "mood", "story"})


def normalize_tone(tone: str | None) -> str:
    t = (tone or "mood").strip().lower()
    return t if t in VALID_TONES else "mood"


def max_chars_for_tone(tone: str) -> int:
    return {"short": 60, "mood": 110, "story": 140}[normalize_tone(tone)]


def tone_system_addon(tone: str) -> str:
    t = normalize_tone(tone)
    if t == "short":
        return (
            "\nTON DEMANDÉ : COURT — chaque légende ≤60 caractères, une phrase percutante, "
            "pas de virgule en cascade."
        )
    if t == "story":
        return (
            "\nTON DEMANDÉ : STORY — chaque légende peut faire 2 courtes phrases (≤140 car. total), "
            "narration légère du moment, toujours naturel."
        )
    return (
        "\nTON DEMANDÉ : MOOD — ambiance et sensation (≤110 car.), sobre et premium."
    )


def tone_user_hint(tone: str) -> str:
    t = normalize_tone(tone)
    if t == "short":
        return "Style court et punchy."
    if t == "story":
        return "Style narration légère en 1–2 phrases."
    return "Style mood / ambiance du moment."


def _truncate_words(text: str, limit: int) -> str:
    t = text.strip()
    if len(t) <= limit:
        return t
    cut = t[: limit + 1]
    if " " in cut:
        return cut.rsplit(" ", 1)[0].rstrip(".,;") + "."
    return cut[:limit].rstrip(".,;") + "."


def apply_tone_to_captions(
    captions: list[str],
    tone: str,
    *,
    category: str = "lifestyle",
    caption_category: str | None = None,
) -> list[str]:
    from services.caption_emoji import ensure_captions_emoji

    t = normalize_tone(tone)
    limit = max_chars_for_tone(t)
    out: list[str] = []
    for raw in captions:
        line = re.sub(r"\s+", " ", raw.strip())
        if not line:
            continue
        if t == "short":
            shaped = _truncate_words(line, limit)
        elif t == "story" and len(line) < 72 and "." not in line[:50]:
            extra = " On garde ce moment."
            shaped = _truncate_words(line + extra, limit)
        else:
            shaped = _truncate_words(line, limit)
        out.append(shaped)
    with_emoji = ensure_captions_emoji(
        out[:3],
        category=category,
        caption_category=caption_category,
    )
    # L'ajout d'emoji peut dépasser la limite: on enforce une dernière passe.
    return [_truncate_words(line, limit) for line in with_emoji][:3]
