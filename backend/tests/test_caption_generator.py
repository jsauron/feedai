from __future__ import annotations

import asyncio

from services import caption_generator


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
