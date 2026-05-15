from __future__ import annotations

import io

from PIL import Image

# Taille max envoyée à OpenAI Vision (économie tokens).
OPENAI_IMAGE_MAX_EDGE = 512


def resize_for_openai(image_bytes: bytes, max_edge: int = OPENAI_IMAGE_MAX_EDGE) -> bytes:
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    img.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)
    out = io.BytesIO()
    img.save(out, format="JPEG", quality=72, optimize=True)
    return out.getvalue()
