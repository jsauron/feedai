from __future__ import annotations

from models.feed import FeedPhotoInput, FeedSlot
from models.photo import PhotoScores
from services.feed_curator import curate_slots_heuristic
from services.score_normalize import feed_rhythm_bucket


def _photo(pid: str, category: str, overall: int = 80) -> FeedPhotoInput:
    return FeedPhotoInput(
        id=pid,
        scores=PhotoScores(
            sharpness=80,
            exposure=80,
            composition=80,
            aesthetic=80,
            naturalness=80,
            overall=overall,
            category=category,
            reject=False,
            reason="Test",
        ),
    )


def test_feed_rhythm_bucket_mapping():
    assert feed_rhythm_bucket("portrait") == "portrait"
    assert feed_rhythm_bucket("selfie") == "selfie"
    assert feed_rhythm_bucket("animal") == "animal"
    assert feed_rhythm_bucket("animals") == "animal"
    assert feed_rhythm_bucket("landscape") == "landscape"
    assert feed_rhythm_bucket("sport") == "landscape"
    assert feed_rhythm_bucket("lifestyle") == "portrait"


def test_curate_prioritizes_visual_variety_in_hook_row():
    slots = [
        FeedSlot(photo_ids=["p1"], kind="single"),
        FeedSlot(photo_ids=["s1"], kind="single"),
        FeedSlot(photo_ids=["a1"], kind="single"),
        FeedSlot(photo_ids=["l1"], kind="single"),
        FeedSlot(photo_ids=["p2"], kind="single"),
    ]
    by_id = {
        "p1": _photo("p1", "portrait", 90),
        "p2": _photo("p2", "portrait", 70),
        "s1": _photo("s1", "selfie", 85),
        "a1": _photo("a1", "animal", 88),
        "l1": _photo("l1", "landscape", 82),
    }
    ordered = curate_slots_heuristic(slots, by_id)
    heroes = [s.photo_ids[0] for s in ordered]
    buckets = [feed_rhythm_bucket(by_id[h].scores.category) for h in heroes[:3]]
    assert len(set(buckets)) >= 2
    assert heroes[0] == "p1"
    assert "a1" in heroes[:3] and "s1" in heroes[:3]


def test_curate_separates_consecutive_carousels():
    slots = [
        FeedSlot(photo_ids=["c1", "c2"], kind="carousel"),
        FeedSlot(photo_ids=["c3", "c4"], kind="carousel"),
        FeedSlot(photo_ids=["s1"], kind="single"),
    ]
    by_id = {
        "c1": _photo("c1", "lifestyle", 80),
        "c2": _photo("c2", "lifestyle", 78),
        "c3": _photo("c3", "lifestyle", 85),
        "c4": _photo("c4", "lifestyle", 82),
        "s1": _photo("s1", "portrait", 70),
    }
    ordered = curate_slots_heuristic(slots, by_id)
    kinds = [s.kind for s in ordered]
    for i in range(1, len(kinds)):
        assert not (kinds[i] == "carousel" and kinds[i - 1] == "carousel")
