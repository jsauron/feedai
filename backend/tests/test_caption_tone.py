from __future__ import annotations

from services.caption_tone import apply_tone_to_captions, normalize_tone


def test_normalize_tone_defaults_to_mood():
    assert normalize_tone("") == "mood"
    assert normalize_tone("invalid") == "mood"


def test_apply_tone_short_truncates():
    long = "Une phrase très longue qui dépasse largement soixante caractères pour le test."
    out = apply_tone_to_captions([long], "short")
    assert len(out[0]) <= 61
