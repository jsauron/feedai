from __future__ import annotations

import json
import logging
import os
from typing import Iterable

from models.feed import FeedPhotoInput, FeedSlot
from services.feed_prompts import CAROUSEL_SYSTEM_PROMPT
from services.openai_client import create_openai_client
from services.photo_clustering import INSTAGRAM_CAROUSEL_MAX, _build_slot, _split_carousel_chunks

logger = logging.getLogger("feedai.carousel")


def _photo_context(photo: FeedPhotoInput) -> dict:
    return {
        "id": photo.id,
        "overall": photo.scores.overall,
        "category": photo.scores.category,
        "reason": photo.scores.reason,
        "taken_at": photo.taken_at,
        "latitude": photo.latitude,
        "longitude": photo.longitude,
    }


def _slots_from_groups(
    photos_by_id: dict[str, FeedPhotoInput],
    groups: list[list[str]],
    reasons: list[str],
) -> list[FeedSlot]:
    slots: list[FeedSlot] = []
    for index, group_ids in enumerate(groups):
        chunk_photos = [photos_by_id[pid] for pid in group_ids if pid in photos_by_id]
        if not chunk_photos:
            continue
        reason = reasons[index] if index < len(reasons) else "Carrousel Instagram"
        for chunk in _split_carousel_chunks(chunk_photos):
            slot = _build_slot(chunk)
            if len(chunk) > 1:
                slot = FeedSlot(photo_ids=slot.photo_ids, kind="carousel", reason=reason)
            slots.append(slot)
    return slots


def _validate_groups(
    photo_ids: set[str],
    groups: list[list[str]],
) -> bool:
    seen: set[str] = set()
    for group in groups:
        if not group:
            return False
        if len(group) > INSTAGRAM_CAROUSEL_MAX:
            return False
        for pid in group:
            if pid not in photo_ids or pid in seen:
                return False
            seen.add(pid)
    return seen == photo_ids


async def refine_carousels_with_ai(
    photos: Iterable[FeedPhotoInput],
    heuristic_slots: list[FeedSlot],
) -> list[FeedSlot]:
    """
    Affine les carrousels via OpenAI (métadonnées + scores).
    Retombe sur heuristiques si clé absente ou erreur.
    """
    items = list(photos)
    if len(items) < 2:
        return heuristic_slots

    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        return heuristic_slots

    by_id = {p.id: p for p in items}
    payload = {
        "photos": [_photo_context(p) for p in items],
        "heuristic_preview": [
            {"photo_ids": s.photo_ids, "kind": s.kind, "reason": s.reason} for s in heuristic_slots
        ],
    }

    try:
        client = create_openai_client(api_key=api_key)
        response = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": CAROUSEL_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": f"Regroupe ces photos pour un feed Instagram cohérent :\n{json.dumps(payload, ensure_ascii=False)}",
                },
            ],
            max_tokens=1200,
            temperature=0.2,
        )
        raw = response.choices[0].message.content or "{}"
        start = raw.find("{")
        end = raw.rfind("}") + 1
        data = json.loads(raw[start:end])
        groups = data.get("groups", [])
        reasons = data.get("reasons", [])

        if not isinstance(groups, list) or not _validate_groups(set(by_id.keys()), groups):
            logger.warning("carousel AI: invalid groups, using heuristics")
            return heuristic_slots

        refined = _slots_from_groups(by_id, groups, reasons if isinstance(reasons, list) else [])
        return refined if refined else heuristic_slots
    except Exception:
        logger.exception("carousel AI refinement failed, using heuristics")
        return heuristic_slots
