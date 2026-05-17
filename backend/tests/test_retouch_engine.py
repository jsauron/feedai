from __future__ import annotations

import io

from PIL import Image

from services.mono_selection import should_apply_monochrome
from services.retouch_engine import apply_professional_retouch, parse_direction_hints
from services.style_presets import get_style_preset


def _solid_jpeg(r: int, g: int, b: int) -> bytes:
    img = Image.new("RGB", (64, 64), (r, g, b))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def test_direction_prefer_mix_not_force_all():
    hints = parse_direction_hints("Feed noir et blanc éditorial type magazine")
    assert hints.get("prefer_mix") is True
    assert hints.get("force_all") is False


def test_editorial_bw_preset_not_global_monochrome():
    preset = get_style_preset("editorial_bw")
    assert preset.monochrome is False


def test_retouch_produces_bytes():
    raw = _solid_jpeg(120, 90, 70)
    out = apply_professional_retouch(raw, "editorial_bw", "noir et blanc", "portrait")
    assert len(out) > 100


def test_mix_styles_keep_saturated_photos_in_color():
    raw = _solid_jpeg(220, 40, 35)
    assert should_apply_monochrome(raw, "editorial_bw", category="portrait") is False
    assert should_apply_monochrome(raw, "minimal_parisian", category="portrait") is False


def test_force_all_mono_still_overrides_mix_thresholds():
    raw = _solid_jpeg(220, 40, 35)
    assert (
        should_apply_monochrome(
            raw,
            "minimal_parisian",
            artistic_direction="tout en noir et blanc",
            category="portrait",
        )
        is True
    )
