from __future__ import annotations

from models.feed import FeedPhotoInput
from models.photo import PhotoScores
from services.photo_clustering import cluster_photos


def _scores(category: str = "lifestyle", overall: int = 80) -> PhotoScores:
    return PhotoScores(
        sharpness=80,
        exposure=80,
        composition=80,
        aesthetic=80,
        naturalness=80,
        overall=overall,
        category=category,
        reject=False,
        reason="Test",
    )


def _photo(
    pid: str,
    *,
    taken_at: int | None = None,
    lat: float | None = None,
    lon: float | None = None,
    import_index: int | None = None,
    category: str = "lifestyle",
    overall: int = 80,
) -> FeedPhotoInput:
    return FeedPhotoInput(
        id=pid,
        scores=_scores(category, overall),
        taken_at=taken_at,
        latitude=lat,
        longitude=lon,
        import_index=import_index,
    )


def test_burst_groups_into_carousel():
    base = 1_700_000_000_000
    photos = [
        _photo("a", taken_at=base, lat=48.85, lon=2.35),
        _photo("b", taken_at=base + 2_000, lat=48.8501, lon=2.3501),
        _photo("c", taken_at=base + 5_000, lat=48.8502, lon=2.3502),
    ]
    slots = cluster_photos(photos)
    assert len(slots) == 1
    assert slots[0].kind == "carousel"
    assert len(slots[0].photo_ids) == 3


def test_different_cities_stay_separate():
    base = 1_700_000_000_000
    photos = [
        _photo("paris", taken_at=base, lat=48.85, lon=2.35),
        _photo("tokyo", taken_at=base + 1_000, lat=35.68, lon=139.69),
    ]
    slots = cluster_photos(photos)
    assert len(slots) == 2
    assert all(s.kind == "single" for s in slots)


def test_same_venue_same_day_carousel():
    base = 1_700_000_000_000
    photos = [
        _photo("a", taken_at=base, lat=48.8566, lon=2.3522),
        _photo("b", taken_at=base + 15 * 60_000, lat=48.8568, lon=2.3520, overall=90),
    ]
    slots = cluster_photos(photos)
    assert len(slots) == 1
    assert slots[0].kind == "carousel"
    assert slots[0].photo_ids[0] == "b"


def test_non_adjacent_same_place_merges():
    """Union-find : A et C même spot proche dans le temps, B ailleurs — A+C carrousel."""
    base = 1_700_000_000_000
    photos = [
        _photo("a", taken_at=base, lat=48.85, lon=2.35),
        _photo("b", taken_at=base + 60_000, lat=40.0, lon=-74.0),
        _photo("c", taken_at=base + 120_000, lat=48.8501, lon=2.3501),
    ]
    slots = cluster_photos(photos)
    carousel = next((s for s in slots if s.kind == "carousel"), None)
    assert carousel is not None
    assert set(carousel.photo_ids) == {"a", "c"}
    assert len(slots) == 2


def test_scene_only_does_not_carousel():
    """Même catégorie IA sans GPS ni proximité temporelle → posts séparés."""
    base = 1_700_000_000_000
    photos = [
        _photo("a", taken_at=base, category="lifestyle"),
        _photo("b", taken_at=base + 2 * 60 * 60_000, category="lifestyle"),
    ]
    slots = cluster_photos(photos)
    assert len(slots) == 2
    assert all(s.kind == "single" for s in slots)


def test_adjacent_import_with_burst_time_carousels():
    base = 1_700_000_000_000
    photos = [
        _photo("a", taken_at=base, import_index=0),
        _photo("b", taken_at=base + 5_000, import_index=1),
    ]
    slots = cluster_photos(photos)
    assert len(slots) == 1
    assert slots[0].kind == "carousel"


def test_import_order_without_metadata_stays_single():
    """Sans import_index ni horodatage → posts séparés."""
    photos = [
        _photo("a", category="portrait"),
        _photo("b", category="portrait"),
        _photo("c", category="portrait"),
    ]
    slots = cluster_photos(photos)
    assert len(slots) == 3
    assert all(s.kind == "single" for s in slots)


def test_consecutive_import_without_exif_carousels():
    """Sélection galerie multi-photos sans EXIF → carrousel par import consécutif."""
    photos = [
        _photo("a", import_index=0),
        _photo("b", import_index=1),
        _photo("c", import_index=2),
    ]
    slots = cluster_photos(photos)
    assert len(slots) == 1
    assert slots[0].kind == "carousel"
    assert len(slots[0].photo_ids) == 3


def test_long_import_only_chain_splits():
    """10 imports sans EXIF/GPS → plusieurs carrousels (max 8), pas un seul bloc."""
    photos = [_photo(f"p{i}", import_index=i) for i in range(10)]
    slots = cluster_photos(photos)
    assert len(slots) == 2
    assert all(s.kind == "carousel" for s in slots)
    assert sum(len(s.photo_ids) for s in slots) == 10
    assert max(len(s.photo_ids) for s in slots) == 8
