from __future__ import annotations

import io

from fastapi import HTTPException
from PIL import Image

# Limite anti bomb Pillow (≈ 25 MP)
Image.MAX_IMAGE_PIXELS = 25_000_000


def validate_image_bytes(raw: bytes, *, max_bytes: int = 12 * 1024 * 1024) -> bytes:
    if len(raw) > max_bytes:
        raise HTTPException(status_code=400, detail="Image trop volumineuse")
    if len(raw) < 12:
        raise HTTPException(status_code=400, detail="Fichier image invalide")

    try:
        with Image.open(io.BytesIO(raw)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw)) as img:
            img.load()
            w, h = img.size
            if w < 32 or h < 32:
                raise HTTPException(status_code=400, detail="Image trop petite")
            if max(w, h) > 8000:
                raise HTTPException(status_code=400, detail="Image trop grande")
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Fichier image invalide ou corrompu") from exc

    return raw


def clamp_text(value: str, max_len: int) -> str:
    return (value or "")[:max_len]
