"""Tests mix N&B — minimal_parisian ne doit pas tout passer en monochrome."""

from __future__ import annotations

import io

import numpy as np
from PIL import Image

from services.mono_selection import should_apply_monochrome


def _jpeg_bytes(rgb: np.ndarray) -> bytes:
    img = Image.fromarray(rgb.astype(np.uint8), mode="RGB")
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


def _solid(w: int, h: int, color: tuple[int, int, int]) -> bytes:
    arr = np.zeros((h, w, 3), dtype=np.uint8)
    arr[:, :] = color
    return _jpeg_bytes(arr)


def test_minimal_parisian_landscape_stays_color():
    # Paysage saturé (bleu ciel / vert)
    data = _solid(800, 400, (40, 140, 220))
    assert (
        should_apply_monochrome(
            data,
            "minimal_parisian",
            user_artistic_direction="",
            category="landscape",
        )
        is False
    )


def test_minimal_parisian_builtin_direction_does_not_force_mono():
    """Le brief preset ne doit plus déclencher prefer_mix via « N&B »."""
    data = _solid(400, 600, (180, 160, 150))
    from services.style_directions import resolve_artistic_direction

    builtin = resolve_artistic_direction("minimal_parisian", "")
    assert should_apply_monochrome(
        data,
        "minimal_parisian",
        artistic_direction=builtin,
        category="landscape",
        user_artistic_direction="",
    ) is False


def test_soft_luxury_never_monochrome():
    data = _solid(400, 600, (200, 180, 160))
    assert (
        should_apply_monochrome(
            data,
            "soft_luxury",
            user_artistic_direction="",
            category="portrait",
        )
        is False
    )


def test_legacy_clean_girl_maps_to_soft_luxury_no_mono():
    data = _solid(400, 600, (200, 180, 160))
    assert (
        should_apply_monochrome(
            data,
            "clean_girl",
            user_artistic_direction="",
            category="portrait",
        )
        is False
    )
