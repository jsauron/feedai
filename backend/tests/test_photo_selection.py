from __future__ import annotations

from models.photo import PhotoScores
from models.feed import FeedPhotoInput
from services.photo_selection import filter_usable_photos, is_hard_reject


def _photo(pid: str, overall: int, reject: bool = False) -> FeedPhotoInput:
    return FeedPhotoInput(
        id=pid,
        scores=PhotoScores(
            sharpness=overall,
            exposure=overall,
            composition=overall,
            aesthetic=overall,
            naturalness=overall,
            overall=overall,
            category="lifestyle",
            reject=reject,
            reason="test",
        ),
    )


def test_is_hard_reject_only_catastrophic():
    assert is_hard_reject(_photo("a", 25).scores) is True
    assert is_hard_reject(_photo("b", 50, reject=True).scores) is False


def test_filter_keeps_most_of_large_import():
    items = [_photo(f"p{i}", 55 + (i % 10), reject=(i % 3 == 0)) for i in range(50)]
    kept = filter_usable_photos(items)
    assert len(kept) >= 45
