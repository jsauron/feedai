from __future__ import annotations

import io

import numpy as np
from PIL import Image

from services.photo_grade_adaptation import adapt_preset_for_image, grade_strength_for_image
from services.retouch_engine import apply_professional_retouch
from services.style_presets import get_style_preset


def _jpeg_array(mean_lum: float) -> bytes:
    v = int(mean_lum * 255)
    img = Image.fromarray(
        np.full((80, 80, 3), v, dtype=np.uint8),
        mode="RGB",
    )
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def test_dark_photo_gets_more_brightness_than_bright():
    base = get_style_preset("natural_editorial")
    dark_traits = {"mean_lum": 0.22, "contrast": 0.1, "saturation": 0.2, "category": "portrait"}
    bright_traits = {"mean_lum": 0.82, "contrast": 0.1, "saturation": 0.2, "category": "portrait"}
    dark = adapt_preset_for_image(base, dark_traits, category="portrait", style_id="natural_editorial")
    bright = adapt_preset_for_image(base, bright_traits, category="portrait", style_id="natural_editorial")
    assert dark.brightness > bright.brightness


def test_mono_pipeline_differs_from_raw_color():
    raw = _jpeg_array(0.45)
    out_color_style = apply_professional_retouch(raw, "soft_luxury", "", "lifestyle")
    out_bw = apply_professional_retouch(raw, "editorial_bw", "tout en noir et blanc", "portrait")
    assert out_color_style != out_bw
    assert len(out_bw) > 500


def test_underexposed_gets_higher_strength():
    dark_traits = {"mean_lum": 0.25, "contrast": 0.08, "saturation": 0.2}
    normal_traits = {"mean_lum": 0.5, "contrast": 0.14, "saturation": 0.2}
    assert grade_strength_for_image(dark_traits) >= grade_strength_for_image(normal_traits)
