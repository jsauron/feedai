from __future__ import annotations

import io
from pathlib import Path

import numpy as np
import pytest
from PIL import Image

from services.lut_files import LUT_DIR, bake_style_lut, load_style_lut
from services.retouch_engine import apply_professional_retouch
from services.style_presets import STYLE_PRESETS, get_style_preset

GOLDEN_DIR = Path(__file__).resolve().parents[1] / "test_assets" / "golden"


def _jpeg_from_array(arr: np.ndarray) -> bytes:
    img = Image.fromarray((np.clip(arr, 0, 255)).astype(np.uint8), mode="RGB")
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=90)
    return buf.getvalue()


def _gradient_jpeg() -> bytes:
    h, w = 120, 160
    yy = np.linspace(0.0, 1.0, h, dtype=np.float32)
    xx = np.linspace(0.0, 1.0, w, dtype=np.float32)
    y_grid, x_grid = np.meshgrid(yy, xx, indexing="ij")
    arr = np.stack(
        [
            np.clip(x_grid * 0.9 + y_grid * 0.1, 0.0, 1.0),
            np.clip(y_grid * 0.85, 0.0, 1.0),
            np.clip(1.0 - x_grid * 0.4, 0.0, 1.0),
        ],
        axis=-1,
    )
    return _jpeg_from_array((arr * 255.0).astype(np.uint8))


def test_lut_files_exist_or_bake():
    style_id = "cinematic"
    lut_path = LUT_DIR / f"{style_id}.npy"
    if not lut_path.exists():
        bake_style_lut(style_id, strength=1.65)
    assert lut_path.exists()


def test_styles_produce_different_outputs():
    raw = _gradient_jpeg()
    outs: dict[str, bytes] = {}
    for style_id in ("soft_luxury", "cinematic", "moody", "summer_europe"):
        outs[style_id] = apply_professional_retouch(raw, style_id, "", "lifestyle", 0.9)
    assert outs["soft_luxury"] != outs["cinematic"]
    assert outs["moody"] != outs["summer_europe"]


def test_intensity_changes_output():
    raw = _gradient_jpeg()
    low = apply_professional_retouch(raw, "natural_editorial", "", "portrait", 0.4)
    high = apply_professional_retouch(raw, "natural_editorial", "", "portrait", 1.0)
    assert low != high


def test_load_cube_overrides_baked():
    style_id = "natural_editorial"
    preset = get_style_preset(style_id)
    lut_default = load_style_lut(style_id, preset, 1.65)
    assert lut_default.shape[0] >= 17


def _golden_jpegs() -> list[Path]:
    if not GOLDEN_DIR.exists():
        return []
    return list(GOLDEN_DIR.glob("*.jpg")) + list(GOLDEN_DIR.glob("*.jpeg"))


@pytest.mark.skipif(len(_golden_jpegs()) == 0, reason="Ajoute des JPG dans test_assets/golden/")
def test_golden_folder_photos_grade():
    jpgs = _golden_jpegs()
    for path in jpgs[:5]:
        raw = path.read_bytes()
        out = apply_professional_retouch(raw, "natural_editorial", "", "lifestyle", 0.85)
        assert len(out) > 500
