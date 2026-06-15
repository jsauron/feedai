from __future__ import annotations

import asyncio

from services import caption_generator
from services.local_captions import generate_local_captions


def test_generate_captions_fallback_keeps_requested_tone(monkeypatch):
    monkeypatch.setattr(caption_generator, "generate_local_captions", lambda **_: [])
    monkeypatch.setattr(caption_generator, "filter_captions", lambda items: items)
    monkeypatch.setattr(caption_generator, "should_use_openai", lambda *_args, **_kwargs: False)

    out = asyncio.run(
        caption_generator.generate_captions(
            b"fake-image",
            style_name="FeedAI",
            style_id="natural_editorial",
            tone="short",
            caption_category="ambiance",
        )
    )

    assert out
    assert all(len(line) <= 61 for line in out)


def test_local_quote_captions_are_supported_without_lyrics():
    out = generate_local_captions(
        style_name="FeedAI",
        style_id="minimal_parisian",
        category="portrait",
        tone="short",
        caption_category="quote",
    )

    assert len(out) == 3
    assert all(len(line) <= 61 for line in out)
    assert not any("lyrics" in line.lower() for line in out)


def test_local_minimal_captions_follow_visual_category():
    out = generate_local_captions(
        style_name="FeedAI",
        style_id="natural_editorial",
        category="landscape",
        tone="short",
        caption_category="minimal",
    )

    assert len(out) == 3
    landscape_minimal = {
        "Grand air.",
        "Horizon.",
        "Respirer.",
        "Bleu calme.",
        "Là-bas.",
        "Le large.",
        "Pause dehors.",
        "Rien devant.",
    }
    assert all(line in landscape_minimal for line in out)
