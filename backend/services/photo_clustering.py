from __future__ import annotations

import math
from typing import Iterable, Optional

from models.feed import FeedPhotoInput, FeedSlot

# Limites alignées sur Instagram
INSTAGRAM_CAROUSEL_MAX = 10

# Fenêtres temporelles (ms) — carrousels = quasi-même prise ou même lieu, pas « même vibe »
BURST_MS = 15_000  # rafale / burst (quasi identiques)
# Série galerie sans EXIF/GPS : évite un carrousel géant sur 20+ imports consécutifs
IMPORT_ONLY_MAX_CHAIN = 8
SAME_MOMENT_MS = 3 * 60_000  # même instant au même endroit
SAME_SESSION_MS = 25 * 60_000  # même point GPS, session courte
SAME_PLACE_DAY_MS = 4 * 60 * 60_000  # même spot le même jour (ex. monument, café)

# Distances GPS (mètres)
LOCATION_SAME_SPOT_M = 40  # même cadre / même lieu précis
LOCATION_SAME_VENUE_M = 120  # même établissement (restaurant, salle)


class _UnionFind:
    def __init__(self, ids: list[str]) -> None:
        self.parent = {i: i for i in ids}

    def find(self, node: str) -> str:
        parent = self.parent[node]
        if parent != node:
            self.parent[node] = self.find(parent)
        return self.parent[node]

    def union(self, a: str, b: str) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.parent[rb] = ra


def _haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6_371_000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlon / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def _distance_m(a: FeedPhotoInput, b: FeedPhotoInput) -> Optional[float]:
    if (
        a.latitude is None
        or a.longitude is None
        or b.latitude is None
        or b.longitude is None
    ):
        return None
    return _haversine_m(a.latitude, a.longitude, b.latitude, b.longitude)


def _same_place(a: FeedPhotoInput, b: FeedPhotoInput, max_m: float) -> bool:
    dist = _distance_m(a, b)
    return dist is not None and dist <= max_m


def _effective_taken_at(photo: FeedPhotoInput) -> Optional[int]:
    """Horodatage EXIF réel uniquement — pas de delta synthétique via import_index."""
    if photo.taken_at is not None:
        return photo.taken_at
    return None


def _is_import_only_photo(photo: FeedPhotoInput) -> bool:
    return photo.taken_at is None and (
        photo.latitude is None or photo.longitude is None
    )


def _split_import_only_groups(groups: list[list[FeedPhotoInput]]) -> list[list[FeedPhotoInput]]:
    out: list[list[FeedPhotoInput]] = []
    for group in groups:
        if len(group) <= IMPORT_ONLY_MAX_CHAIN or not all(_is_import_only_photo(p) for p in group):
            out.append(group)
            continue
        ordered = sorted(
            group,
            key=lambda p: p.import_index if p.import_index is not None else 10**9,
        )
        for i in range(0, len(ordered), IMPORT_ONLY_MAX_CHAIN):
            out.append(ordered[i : i + IMPORT_ONLY_MAX_CHAIN])
    return out


def _time_delta_ms(a: FeedPhotoInput, b: FeedPhotoInput) -> Optional[int]:
    ta = _effective_taken_at(a)
    tb = _effective_taken_at(b)
    if ta is None or tb is None:
        return None
    return abs(ta - tb)


def _same_calendar_day(a: FeedPhotoInput, b: FeedPhotoInput) -> bool:
    if a.taken_at is None or b.taken_at is None:
        return False
    day_ms = 86_400_000
    return (a.taken_at // day_ms) == (b.taken_at // day_ms)


def _adjacent_in_import(a: FeedPhotoInput, b: FeedPhotoInput) -> bool:
    if a.import_index is None or b.import_index is None:
        return False
    return abs(a.import_index - b.import_index) == 1


def _link_reason(
    a: FeedPhotoInput,
    b: FeedPhotoInput,
    *,
    index_a: int = 0,
    index_b: int = 0,
) -> Optional[str]:
    """
    Carrousel uniquement si preuve forte : rafale, même lieu GPS, ou quasi-même instant.
    Pas de regroupement par catégorie IA ou « ambiance » seule.
    """
    _ = index_a, index_b
    dt = _time_delta_ms(a, b)
    spot = _same_place(a, b, LOCATION_SAME_SPOT_M)
    venue = _same_place(a, b, LOCATION_SAME_VENUE_M)

    if dt is not None:
        # Rafale : même lieu GPS ou sélection galerie consécutive (pas deux villes à 1 s d'écart)
        if dt <= BURST_MS and (spot or venue):
            return "Rafale — prises quasi identiques"
        if dt <= BURST_MS and _adjacent_in_import(a, b):
            return "Rafale — sélection galerie"
        # Rafale + photos consécutives dans la sélection (Live Photo, multi-sélection)
        if dt <= SAME_MOMENT_MS and _adjacent_in_import(a, b):
            return "Rafale — sélection galerie"
        # Même endroit précis, court intervalle
        if dt <= SAME_MOMENT_MS and spot:
            return "Même instant — même lieu"
        if dt <= SAME_MOMENT_MS and venue:
            return "Même instant — même endroit"
        if dt <= SAME_SESSION_MS and spot:
            return "Même session — même point GPS"
        if dt <= SAME_PLACE_DAY_MS and spot and _same_calendar_day(a, b):
            return "Même lieu dans la journée"
        if dt <= SAME_PLACE_DAY_MS and venue and _same_calendar_day(a, b):
            return "Même endroit dans la journée"

    # GPS sans horodatage fiable : uniquement si quasi même coordonnées
    if dt is None and spot:
        return "Même lieu (GPS)"

    # Import galerie consécutif (souvent sans EXIF après compression)
    if dt is None and _adjacent_in_import(a, b):
        return "Série galerie — photos consécutives"
    if dt is not None and dt <= BURST_MS and _adjacent_in_import(a, b):
        return "Rafale — sélection galerie"

    return None


def _group_reason(photos: list[FeedPhotoInput]) -> str:
    if len(photos) < 2:
        return photos[0].scores.reason if photos else ""

    reasons: dict[str, int] = {}
    for i in range(len(photos)):
        for j in range(i + 1, len(photos)):
            reason = _link_reason(photos[i], photos[j], index_a=i, index_b=j)
            if reason:
                reasons[reason] = reasons.get(reason, 0) + 1

    if reasons:
        return max(reasons, key=reasons.get)

    return "Même série de photos"


def _order_group(photos: list[FeedPhotoInput]) -> list[FeedPhotoInput]:
    """Hero = meilleur score ; le reste suit l'ordre chronologique (storytelling)."""
    return sorted(
        photos,
        key=lambda p: (
            -p.scores.overall,
            _effective_taken_at(p) if _effective_taken_at(p) is not None else 10**15,
        ),
    )


def _split_carousel_chunks(photos: list[FeedPhotoInput]) -> list[list[FeedPhotoInput]]:
    if len(photos) <= INSTAGRAM_CAROUSEL_MAX:
        return [photos]

    chronological = sorted(
        photos, key=lambda p: _effective_taken_at(p) if _effective_taken_at(p) is not None else 10**15
    )
    chunks: list[list[FeedPhotoInput]] = []
    for i in range(0, len(chronological), INSTAGRAM_CAROUSEL_MAX):
        chunk = chronological[i : i + INSTAGRAM_CAROUSEL_MAX]
        chunks.append(_order_group(chunk))
    return chunks


def _build_slot(group: list[FeedPhotoInput]) -> FeedSlot:
    ordered = _order_group(group)
    ids = [p.id for p in ordered]
    if len(ids) > 1:
        return FeedSlot(photo_ids=ids, kind="carousel", reason=_group_reason(group))
    return FeedSlot(photo_ids=ids, kind="single", reason=ordered[0].scores.reason)


def cluster_photos(photos: Iterable[FeedPhotoInput]) -> list[FeedSlot]:
    """
    Regroupe en slots Instagram (single ou carrousel max 10).
    Carrousel seulement si rafale, même lieu GPS ou quasi-même instant — pas par thème seul.
    """
    items = list(photos)
    if not items:
        return []

    indexed = list(enumerate(items))
    by_id = {p.id: p for p in items}
    index_by_id = {p.id: idx for idx, p in indexed}
    uf = _UnionFind(list(by_id.keys()))

    ids = list(by_id.keys())
    for i in range(len(ids)):
        for j in range(i + 1, len(ids)):
            a, b = by_id[ids[i]], by_id[ids[j]]
            if _link_reason(
                a,
                b,
                index_a=index_by_id[a.id],
                index_b=index_by_id[b.id],
            ):
                uf.union(a.id, b.id)

    grouped: dict[str, list[FeedPhotoInput]] = {}
    for photo in items:
        root = uf.find(photo.id)
        grouped.setdefault(root, []).append(photo)

    slots: list[FeedSlot] = []
    for group in _split_import_only_groups(list(grouped.values())):
        for chunk in _split_carousel_chunks(group):
            slots.append(_build_slot(chunk))

    def _slot_order_key(slot: FeedSlot) -> tuple[int, int]:
        indices = [
            by_id[pid].import_index
            for pid in slot.photo_ids
            if pid in by_id and by_id[pid].import_index is not None
        ]
        times = [
            _effective_taken_at(by_id[pid])
            for pid in slot.photo_ids
            if pid in by_id and _effective_taken_at(by_id[pid]) is not None
        ]
        return (
            min(indices) if indices else 10**6,
            min(times) if times else 10**15,
        )

    return sorted(slots, key=_slot_order_key)
