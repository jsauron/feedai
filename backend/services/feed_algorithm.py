from __future__ import annotations

import uuid
from typing import Iterable

from models.feed import FeedPhotoInput, FeedVariant
from models.photo import PhotoScores


def _sorted_ids(photos: list[FeedPhotoInput], reverse: bool = True) -> list[str]:
    ordered = sorted(photos, key=lambda p: p.scores.overall, reverse=reverse)
    return [p.id for p in ordered]


def _interleave_by_category(photos: list[FeedPhotoInput]) -> list[str]:
    buckets: dict[str, list[str]] = {}
    for p in sorted(photos, key=lambda x: x.scores.overall, reverse=True):
        buckets.setdefault(p.scores.category, []).append(p.id)
    result: list[str] = []
    categories = list(buckets.keys())
    idx = 0
    while len(result) < len(photos):
        added = False
        for cat in categories:
            if buckets[cat]:
                result.append(buckets[cat].pop(0))
                added = True
        if not added:
            break
        idx += 1
    return result


def _alternate_brightness_proxy(photos: list[FeedPhotoInput]) -> list[str]:
    hi = sorted(photos, key=lambda p: p.scores.exposure, reverse=True)
    lo = sorted(photos, key=lambda p: p.scores.exposure)
    result: list[str] = []
    for i in range(max(len(hi), len(lo))):
        if i < len(hi):
            result.append(hi[i].id)
        if i < len(lo) and lo[i].id not in result:
            result.append(lo[i].id)
    for p in photos:
        if p.id not in result:
            result.append(p.id)
    return result


def generate_variants(photos: Iterable[FeedPhotoInput]) -> list[FeedVariant]:
    items = list(photos)
    if not items:
        return []

    orderings = [
        _sorted_ids(items, reverse=True),
        _interleave_by_category(items),
        _alternate_brightness_proxy(items),
    ]

    variants: list[FeedVariant] = []
    for ordering in orderings[:3]:
        variants.append(FeedVariant(id=str(uuid.uuid4()), photo_ids=ordering))
    return variants
