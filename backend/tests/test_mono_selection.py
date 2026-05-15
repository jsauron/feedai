from __future__ import annotations

import io

from PIL import Image

from services.mono_selection import (
    parse_mono_intent,
    should_apply_monochrome,
)


def _jpeg(rgb: tuple[int, int, int], size: tuple[int, int] = (120, 160)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", size, rgb).save(buf, format="JPEG")
    return buf.getvalue()


def test_force_all_monochrome_from_direction():
    intent = parse_mono_intent("Tout en noir et blanc comme un reportage")
    assert intent["force_all"] is True


def test_editorial_bw_keeps_vivid_color():
    """Paysage très saturé → reste en couleur même avec style editorial_bw."""
    vivid = _jpeg((20, 180, 240), (200, 120))
    assert (
        should_apply_monochrome(
            vivid,
            "editorial_bw",
            artistic_direction="",
            category="landscape",
        )
        is False
    )


def test_editorial_bw_portrait_often_mono():
    gray_portrait = _jpeg((90, 85, 80), (100, 140))
    assert (
        should_apply_monochrome(
            gray_portrait,
            "editorial_bw",
            artistic_direction="",
            category="portrait",
        )
        is True
    )


def test_animal_stays_color():
    colorful = _jpeg((200, 40, 30), (140, 140))
    assert (
        should_apply_monochrome(
            colorful,
            "editorial_bw",
            artistic_direction="noir et blanc",
            category="animal",
        )
        is False
    )


def test_color_style_ignores_nb_direction_mix():
    """Summer Europe + brief N&B → reste couleur (mix réservé aux styles éditoriaux)."""
    portrait = _jpeg((90, 85, 80), (100, 140))
    assert (
        should_apply_monochrome(
            portrait,
            "summer_europe",
            artistic_direction="Mix N&B éditorial : portraits en noir et blanc",
            category="portrait",
        )
        is False
    )

