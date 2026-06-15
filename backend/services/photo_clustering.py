from __future__ import annotations

from typing import Iterable, Optional

from models.feed import FeedPhotoInput, FeedSlot

# Limites alignées sur Instagram
INSTAGRAM_CAROUSEL_MAX = 10

# Fenêtres temporelles (ms) — carrousels = quasi-même prise ou même série, pas « même vibe »
BURST_MS = 15_000  # rafale / burst (quasi identiques)
# Série galerie sans EXIF : évite un carrousel géant sur 20+ imports consécutifs
IMPORT_ONLY_MAX_CHAIN = 8
SAME_MOMENT_MS = 3 * 60_000  # même instant / mini-série
SAME_SESSION_MS = 25 * 60_000  # session courte et photos adjacentes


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


def _effective_taken_at(photo: FeedPhotoInput) -> Optional[int]:
    """Horodatage EXIF réel uniquement — pas de delta synthétique via import_index."""
    if photo.taken_at is not None:
        return photo.taken_at
    return None


def _is_import_only_photo(photo: FeedPhotoInput) -> bool:
    return photo.taken_at is None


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


def _adjacent_in_selection(
    a: FeedPhotoInput,
    b: FeedPhotoInput,
    *,
    index_a: int,
    index_b: int,
) -> bool:
    if a.import_index is None or b.import_index is None:
        return abs(index_a - index_b) == 1
    return abs(a.import_index - b.import_index) == 1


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
    Carrousel uniquement si preuve forte : rafale, quasi-même instant ou série importée.
    Pas de regroupement par catégorie IA ou « ambiance » seule.
    """
    dt = _time_delta_ms(a, b)
    adjacent = _adjacent_in_selection(a, b, index_a=index_a, index_b=index_b)

    if dt is not None:
        if dt <= BURST_MS and adjacent:
            return "Rafale — sélection galerie"
        if dt <= SAME_MOMENT_MS and adjacent:
            return "Même instant — sélection galerie"
        if dt <= SAME_SESSION_MS and adjacent and _same_calendar_day(a, b):
            return "Même session — sélection galerie"

    # Import galerie consécutif (souvent sans EXIF après compression)
    if dt is None and _adjacent_in_import(a, b):
        return "Série galerie — photos consécutives"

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
    Carrousel seulement si rafale, quasi-même instant ou série galerie — pas par thème seul.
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
