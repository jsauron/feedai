"""
Curation heuristique du feed : qualité d'abord, rythme visuel, carrousels espacés.
Option IA : OPENAI_CURATE_FEED=true (1 appel OpenAI par generate-feed).
"""

from __future__ import annotations

import json
import logging
import os
from typing import Iterable

from models.feed import FeedPhotoInput, FeedSlot
from services.feed_prompts import CURATE_FEED_SYSTEM_PROMPT, build_curate_user_payload
from services.openai_client import create_openai_client
from services.photo_selection import filter_usable_photos
from services.score_normalize import feed_rhythm_bucket

logger = logging.getLogger("feedai.curator")

# Poids du score IA dans le tri (rythme visuel = priorité)
_QUALITY_WEIGHT = 0.14


def _slot_score(slot: FeedSlot, by_id: dict[str, FeedPhotoInput]) -> int:
    scores = [by_id[pid].scores.overall for pid in slot.photo_ids if pid in by_id]
    return max(scores) if scores else 0


def _hero_category(slot: FeedSlot, by_id: dict[str, FeedPhotoInput]) -> str:
    hero = slot.photo_ids[0] if slot.photo_ids else ""
    if hero in by_id:
        return by_id[hero].scores.category
    return "lifestyle"


def _slot_key(slot: FeedSlot) -> str:
    return ",".join(slot.photo_ids)


def _effective_score(
    slot: FeedSlot,
    by_id: dict[str, FeedPhotoInput],
    *,
    last_categories: list[str],
    last_was_carousel: bool,
) -> float:
    """
    Score de placement : homogénéité + variété visuelle.
    Le score IA n'est qu'un léger tie-breaker (pas un tri par notes).
    """
    quality = float(_slot_score(slot, by_id))
    bucket = feed_rhythm_bucket(_hero_category(slot, by_id))

    score = 42.0

    if not last_categories:
        score += quality * _QUALITY_WEIGHT * 1.5
    elif bucket != last_categories[-1]:
        score += 30.0
    if len(last_categories) >= 2 and bucket == last_categories[-1]:
        score -= 38.0
    if slot.kind == "carousel" and last_was_carousel:
        score -= 52.0

    if quality < 42 and last_categories and bucket == last_categories[-1]:
        score -= 10.0

    score += (quality - 50.0) * _QUALITY_WEIGHT
    return score


def _greedy_order_slots(
    slots: list[FeedSlot],
    by_id: dict[str, FeedPhotoInput],
) -> list[FeedSlot]:
    """Classement : rythme visuel homogène + jamais 2 carrousels d'affilée."""
    remaining = list(slots)
    result: list[FeedSlot] = []
    last_categories: list[str] = []
    last_was_carousel = False

    while remaining:
        best: FeedSlot | None = None
        best_score = float("-inf")
        for candidate in remaining:
            score = _effective_score(
                candidate,
                by_id,
                last_categories=last_categories,
                last_was_carousel=last_was_carousel,
            )
            if score > best_score:
                best_score = score
                best = candidate

        if best is None:
            break

        result.append(best)
        remaining.remove(best)
        last_categories.append(feed_rhythm_bucket(_hero_category(best, by_id)))
        if len(last_categories) > 3:
            last_categories.pop(0)
        last_was_carousel = best.kind == "carousel"

    return result


def alternate_visual_rhythm_slots(
    slots: list[FeedSlot],
    by_id: dict[str, FeedPhotoInput],
) -> list[FeedSlot]:
    """API conservée — délègue au classement greedy (qualité > round-robin rigide)."""
    return _greedy_order_slots(slots, by_id)


def _separate_consecutive_carousels(slots: list[FeedSlot]) -> list[FeedSlot]:
    if len(slots) < 2:
        return slots
    out = list(slots)
    i = 1
    while i < len(out):
        if out[i].kind == "carousel" and out[i - 1].kind == "carousel":
            swapped = False
            for j in range(i + 1, len(out)):
                if out[j].kind != "carousel":
                    out[i], out[j] = out[j], out[i]
                    swapped = True
                    break
            if not swapped:
                for j in range(0, i - 1):
                    if out[j].kind != "carousel":
                        out[i], out[j] = out[j], out[i]
                        swapped = True
                        break
            if not swapped:
                i += 1
                continue
            i = max(1, i)
            continue
        i += 1
    return out


def curate_slots_heuristic(
    slots: list[FeedSlot],
    by_id: dict[str, FeedPhotoInput],
) -> list[FeedSlot]:
    ordered = _greedy_order_slots(slots, by_id)
    return _separate_consecutive_carousels(ordered)


def _should_curate_with_ai() -> bool:
    return os.getenv("OPENAI_CURATE_FEED", "").strip().lower() in ("1", "true", "yes")


async def curate_slots(
    slots: list[FeedSlot],
    by_id: dict[str, FeedPhotoInput],
    *,
    style_id: str = "natural_editorial",
    artistic_direction: str = "",
) -> list[FeedSlot]:
    if not slots:
        return slots
    if not _should_curate_with_ai():
        return curate_slots_heuristic(slots, by_id)

    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        return curate_slots_heuristic(slots, by_id)

    summary = []
    for i, slot in enumerate(slots):
        hero = slot.photo_ids[0] if slot.photo_ids else ""
        photo = by_id.get(hero)
        summary.append(
            {
                "slot_index": i,
                "kind": slot.kind,
                "photo_ids": slot.photo_ids,
                "overall": photo.scores.overall if photo else 0,
                "category": photo.scores.category if photo else "lifestyle",
                "reject": photo.scores.reject if photo else False,
            }
        )

    try:
        client = create_openai_client(api_key=api_key)
        response = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": CURATE_FEED_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": build_curate_user_payload(
                        summary,
                        style_id=style_id,
                        artistic_direction=artistic_direction,
                    ),
                },
            ],
            max_tokens=800,
            temperature=0.25,
        )
        raw = response.choices[0].message.content or "{}"
        start = raw.find("{")
        end = raw.rfind("}") + 1
        data = json.loads(raw[start:end])
        keys = data.get("ordered_slot_keys", [])
        if not isinstance(keys, list):
            return curate_slots_heuristic(slots, by_id)

        indices: list[int] = []
        for k in keys:
            try:
                idx = int(k)
            except (TypeError, ValueError):
                continue
            if 0 <= idx < len(slots) and idx not in indices:
                indices.append(idx)

        if len(indices) != len(slots):
            logger.warning("curate AI: invalid order, using heuristics")
            return curate_slots_heuristic(slots, by_id)

        ordered = [slots[i] for i in indices]
        return _separate_consecutive_carousels(ordered)
    except Exception:
        logger.exception("curate AI failed, using heuristics")
        return curate_slots_heuristic(slots, by_id)
