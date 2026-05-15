"""
Sélection des photos pour le feed — aligné sur feedai/lib/photo-selection.ts
Le flag reject IA = photo faible pour le haut de grille, pas exclusion systématique.
"""

from __future__ import annotations

from typing import Iterable

from models.feed import FeedPhotoInput


def is_hard_reject(scores) -> bool:
    if scores.overall < 28:
        return True
    if scores.sharpness < 32 and scores.overall < 38:
        return True
    if scores.reject and scores.overall < 34:
        return True
    return False


def filter_usable_photos(photos: Iterable[FeedPhotoInput]) -> list[FeedPhotoInput]:
    items = list(photos)
    if not items:
        return []

    kept = [p for p in items if not is_hard_reject(p.scores)]
    min_keep = max(3, int(len(items) * 0.9 + 0.999))

    if len(kept) < min_keep:
        return sorted(items, key=lambda p: p.scores.overall, reverse=True)[: min(len(items), min_keep)]

    return kept
