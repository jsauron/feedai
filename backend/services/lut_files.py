"""
LUT 3D par style — fichiers .cube / .npy + bake depuis preset + split toning.
"""

from __future__ import annotations

import logging
from pathlib import Path

import numpy as np

from services.style_presets import STYLE_PRESETS, StylePreset

logger = logging.getLogger("feedai.lut_files")

LUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "luts"
LUT_SIZE = 33
_LUT_CACHE: dict[str, np.ndarray] = {}


def _lut_npy_path(style_id: str) -> Path:
    return LUT_DIR / f"{style_id}.npy"


def _lut_cube_path(style_id: str) -> Path:
    return LUT_DIR / f"{style_id}.cube"


def parse_cube_file(path: Path, *, expected_size: int | None = None) -> np.ndarray:
    """Parse LUT Adobe .cube → ndarray (S,S,S,3)."""
    text = path.read_text(encoding="utf-8", errors="replace")
    size: int | None = None
    values: list[list[float]] = []

    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if line.upper().startswith("LUT_3D_SIZE"):
            size = int(line.split()[-1])
            continue
        if line.upper().startswith("DOMAIN_"):
            continue
        parts = line.split()
        if len(parts) >= 3:
            try:
                values.append([float(parts[0]), float(parts[1]), float(parts[2])])
            except ValueError:
                continue

    if size is None:
        if expected_size:
            size = expected_size
        else:
            n = len(values)
            size = round(n ** (1 / 3))
    if size ** 3 != len(values):
        raise ValueError(f"LUT invalide {path}: {len(values)} points pour taille {size}")

    arr = np.array(values, dtype=np.float32).reshape(size, size, size, 3)
    return np.clip(arr, 0.0, 1.0)


def write_cube_file(path: Path, lut: np.ndarray) -> None:
    size = lut.shape[0]
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = [
        f"TITLE FeedAI {path.stem}",
        f"LUT_3D_SIZE {size}",
        "",
    ]
    flat = lut.reshape(-1, 3)
    for r, g, b in flat:
        lines.append(f"{r:.6f} {g:.6f} {b:.6f}")
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def build_lut_from_style_pipeline(
    style_id: str,
    preset: StylePreset,
    strength: float,
    *,
    size: int = LUT_SIZE,
) -> np.ndarray:
    """Bake : color grade + split toning sur grille RGB."""
    from services.retouch_engine import _apply_color_grade
    from services.split_toning import apply_split_toning

    coords = np.linspace(0.0, 1.0, size, dtype=np.float32)
    r, g, b = np.meshgrid(coords, coords, coords, indexing="ij")
    grid = np.stack([r, g, b], axis=-1)
    flat = grid.reshape(-1, 3)
    graded = _apply_color_grade(flat, preset, strength)
    graded = apply_split_toning(graded.reshape(size, size, size, 3), style_id, strength)
    return np.clip(graded, 0.0, 1.0).astype(np.float32)


def bake_style_lut(
    style_id: str,
    *,
    strength: float = 1.65,
    size: int = LUT_SIZE,
    write_cube: bool = True,
) -> np.ndarray:
    """Génère et enregistre la LUT d'un style (après retouche manuelle du .cube)."""
    from services.style_presets import get_style_preset

    preset = get_style_preset(style_id)
    lut = build_lut_from_style_pipeline(style_id, preset, strength, size=size)
    LUT_DIR.mkdir(parents=True, exist_ok=True)
    np.save(_lut_npy_path(style_id), lut)
    if write_cube:
        write_cube_file(_lut_cube_path(style_id), lut)
    _LUT_CACHE[style_id] = lut
    logger.info("LUT baked style=%s size=%d path=%s", style_id, size, _lut_npy_path(style_id))
    return lut


def bake_all_style_luts(**kwargs) -> None:
    for style_id in STYLE_PRESETS:
        bake_style_lut(style_id, **kwargs)


def load_style_lut(style_id: str, preset: StylePreset, strength: float) -> np.ndarray:
    """
    Charge LUT disque (.cube prioritaire pour retouche manuelle, sinon .npy).
    Sinon bake en mémoire + sauvegarde .npy.
    """
    if style_id in _LUT_CACHE:
        return _LUT_CACHE[style_id]

    cube_path = _lut_cube_path(style_id)
    npy_path = _lut_npy_path(style_id)

    if cube_path.exists():
        lut = parse_cube_file(cube_path)
        _LUT_CACHE[style_id] = lut
        return lut
    if npy_path.exists():
        lut = np.load(npy_path)
        _LUT_CACHE[style_id] = lut
        return lut

    logger.info("LUT absente pour %s — bake automatique", style_id)
    return bake_style_lut(style_id, strength=strength, write_cube=True)


def invalidate_lut_cache(style_id: str | None = None) -> None:
    if style_id:
        _LUT_CACHE.pop(style_id, None)
    else:
        _LUT_CACHE.clear()
