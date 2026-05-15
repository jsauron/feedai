"""
Filtre anti-légendes « méta » (stratégie feed, agence, prompt visible).
"""

from __future__ import annotations

import re

_META_CAPTION = re.compile(
    r"publication|"
    r"\bfeed\b|"
    r"grille|"
    r"lookbook|"
    r"direction artistique|"
    r"une intention|"
    r"signature visuelle|"
    r"campagne personnelle|"
    r"case par case|"
    r"ton éditorial|"
    r"version publique|"
    r"retouché par|"
    r"agence|"
    r"copywriter|"
    r"brief\b|"
    r"client\s*:|"
    r"note sélection",
    re.IGNORECASE,
)


def looks_like_meta_caption(text: str) -> bool:
    t = (text or "").strip()
    if len(t) < 4:
        return True
    return bool(_META_CAPTION.search(t))


def filter_captions(captions: list[str]) -> list[str]:
    return [c.strip() for c in captions if c.strip() and not looks_like_meta_caption(c)]
