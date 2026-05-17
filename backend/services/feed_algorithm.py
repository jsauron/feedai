from __future__ import annotations

import os
import uuid
from typing import Iterable

from models.feed import FeedPhotoInput, FeedSlot, FeedVariant
from services.carousel_intelligence import refine_carousels_with_ai
from services.feed_curator import curate_slots, filter_usable_photos
from services.score_normalize import FEED_RHYTHM_ORDER, feed_rhythm_bucket
from services.photo_clustering import cluster_photos


def _should_refine_carousels_with_ai(photo_count: int) -> bool:
    flag = os.getenv("OPENAI_REFINE_CAROUSELS", "").strip().lower()
    if flag in ("0", "false", "no"):
        return False
    if flag in ("1", "true", "yes"):
        return True
    return False


def _dedupe_ids(ids: list[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for photo_id in ids:
        if photo_id in seen:
            continue
        seen.add(photo_id)
        out.append(photo_id)
    return out


def _slot_hero_rhythm_bucket(slot: FeedSlot, by_id: dict[str, FeedPhotoInput]) -> str:
    for pid in slot.photo_ids:
        photo = by_id.get(pid)
        if photo:
            return feed_rhythm_bucket(photo.scores.category)
    return "lifestyle"


def _slot_chrono_key(slot: FeedSlot, by_id: dict[str, FeedPhotoInput]) -> int:
    times: list[int] = []
    for pid in slot.photo_ids:
        photo = by_id.get(pid)
        if not photo:
            continue
        if photo.taken_at is not None:
            times.append(photo.taken_at)
        elif photo.import_index is not None:
            times.append(photo.import_index * 15_000)
    return min(times) if times else 10**15


def _order_slots_chronological(slots: list[FeedSlot], by_id: dict[str, FeedPhotoInput]) -> list[FeedSlot]:
    return sorted(slots, key=lambda s: _slot_chrono_key(s, by_id))


def _order_slots_visual_rhythm(slots: list[FeedSlot], by_id: dict[str, FeedPhotoInput]) -> list[FeedSlot]:
    """Entrelacs portrait / selfie / animal / paysage — sans tri par score."""
    buckets: dict[str, list[FeedSlot]] = {}
    order = list(FEED_RHYTHM_ORDER)
    for slot in slots:
        cat = _slot_hero_rhythm_bucket(slot, by_id)
        if cat not in buckets:
            buckets[cat] = []
        buckets[cat].append(slot)

    result: list[FeedSlot] = []
    max_len = max((len(b) for b in buckets.values()), default=0)
    for i in range(max_len):
        for cat in order:
            bucket = buckets.get(cat, [])
            if i < len(bucket):
                result.append(bucket[i])
    for cat, bucket in buckets.items():
        if cat in order:
            continue
        result.extend(bucket)
    return result


def _variant_from_slots(slots: list[FeedSlot]) -> FeedVariant:
    flat = _dedupe_ids([pid for slot in slots for pid in slot.photo_ids])
    return FeedVariant(id=str(uuid.uuid4()), photo_ids=flat, slots=slots)


async def generate_variants(
    photos: Iterable[FeedPhotoInput],
    *,
    style_id: str = "natural_editorial",
    artistic_direction: str = "",
) -> list[FeedVariant]:
    items = filter_usable_photos(photos)
    if not items:
        return []

    by_id = {p.id: p for p in items}
    heuristic_slots = cluster_photos(items)
    base_slots = (
        await refine_carousels_with_ai(items, heuristic_slots)
        if _should_refine_carousels_with_ai(len(items))
        else heuristic_slots
    )

    curated = await curate_slots(
        base_slots,
        by_id,
        style_id=style_id,
        artistic_direction=artistic_direction,
    )

    # Toutes les variantes partent d'une base déjà "style-aware" pour garder
    # une cohérence esthétique du preset, puis changent surtout la logique d'ordre.
    chronological = _order_slots_chronological(curated, by_id)
    rhythm_mix = _order_slots_visual_rhythm(curated, by_id)

    orderings = [
        curated,
        rhythm_mix,
        chronological,
    ]

    variants: list[FeedVariant] = []
    for ordering in orderings[:3]:
        variants.append(_variant_from_slots(ordering))
    return variants
