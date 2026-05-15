#!/usr/bin/env python3
"""
Génère les LUT 3D par style (assets/luts/*.npy + *.cube).

Usage:
  cd backend && .venv/bin/python scripts/bake_style_luts.py

Retouche manuelle : édite assets/luts/<style>.cube dans Lightroom/DaVinci puis relance
ce script (le .cube est prioritaire au chargement).
"""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from services.lut_files import LUT_DIR, bake_all_style_luts, invalidate_lut_cache


def main() -> None:
    invalidate_lut_cache()
    bake_all_style_luts(strength=1.65, write_cube=True)
    print(f"LUT générées dans {LUT_DIR}")


if __name__ == "__main__":
    main()
