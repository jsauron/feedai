from __future__ import annotations

from services.hashtag_suggest import normalize_hashtag_mode, suggest_hashtags


def test_none_mode_returns_empty():
    assert suggest_hashtags(style_id="retro_instant", mode="none") == []


def test_discreet_count_in_range():
    tags = suggest_hashtags(
        style_id="retro_instant",
        category="portrait",
        mode="discreet",
    )
    assert 3 <= len(tags) <= 5
    assert "love" not in tags
    assert all(t.islower() and " " not in t for t in tags)


def test_discovery_more_tags():
    d = suggest_hashtags(style_id="natural_editorial", category="landscape", mode="discovery")
    s = suggest_hashtags(style_id="natural_editorial", category="landscape", mode="discreet")
    assert len(d) >= len(s)
    assert len(d) <= 12


def test_normalize_invalid_mode():
    assert normalize_hashtag_mode("spam") == "none"
