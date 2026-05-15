"""
Hashtags Instagram curatés — niche / style / catégorie (pas de tags spam génériques).
"""

from __future__ import annotations

import hashlib
import re
from typing import Iterable

from services.local_captions import _style_family

VALID_MODES = frozenset({"none", "discreet", "discovery"})

_BANNED = frozenset(
    {
        "love",
        "instagood",
        "photooftheday",
        "instagram",
        "follow",
        "like4like",
        "followme",
        "beautiful",
        "happy",
        "picoftheday",
        "selfie",
        "fashion",
        "art",
        "photography",
        "instadaily",
        "igers",
        "reels",
        "viral",
        "explorepage",
        "trending",
    }
)

_LIMITS = {"discreet": (3, 5), "discovery": (8, 12)}

# (category, style_family) -> pool
_HASHTAG_BANK: dict[tuple[str, str], list[str]] = {
    ("portrait", "editorial"): [
        "portraitphotography",
        "editorialportrait",
        "naturalightportrait",
        "quietmoments",
        "visualpoetry",
        "analogmood",
        "softtones",
        "contrejour",
        "magazinestyle",
        "timelessportrait",
        "filmlook",
        "grainyphoto",
    ],
    ("portrait", "luxury"): [
        "luxurylifestyle",
        "quietluxury",
        "goldenhourportrait",
        "elegantlife",
        "slowliving",
        "softluxury",
        "refinedmoments",
        "champagnehour",
        "timelessstyle",
        "premiumfeel",
    ],
    ("portrait", "retro"): [
        "filmphotography",
        "analogvibes",
        "retroaesthetic",
        "instantfilm",
        "polaroidmood",
        "nostalgicphoto",
        "grainisgood",
        "vintageframes",
        "35mmfilm",
        "retroportrait",
    ],
    ("selfie", "editorial"): [
        "selfportrait",
        "mirrorless",
        "softselfie",
        "naturalselfie",
        "candidmoments",
        "everydayluxury",
        "quietconfidence",
        "minimalselfie",
    ],
    ("landscape", "cinematic"): [
        "landscapephotography",
        "cinematiclandscape",
        "moodygrams",
        "goldenlandscape",
        "wideopen",
        "horizonlines",
        "travelstill",
        "atmosphericlight",
        "earthtones",
        "scenicviews",
    ],
    ("landscape", "summer"): [
        "mediterraneanvibes",
        "coastallife",
        "summerlight",
        "seascape",
        "islandmood",
        "holidaystill",
        "blueskies",
        "warmtones",
    ],
    ("lifestyle", "minimal"): [
        "minimalmood",
        "kinfolklife",
        "slowliving",
        "neutraltones",
        "everydaybeauty",
        "stillmoments",
        "beigeaesthetic",
        "quietcorners",
        "simpleliving",
    ],
    ("lifestyle", "editorial"): [
        "lifestylephotography",
        "editoriallife",
        "visualdiary",
        "everydayeditorial",
        "curatedlife",
        "softmoments",
        "documentyourdays",
    ],
    ("animal", "editorial"): [
        "petphotography",
        "dogsofinstagram",
        "catportrait",
        "animallovers",
        "furryfriend",
        "petportrait",
        "candidpets",
    ],
    ("detail", "minimal"): [
        "stilllifephotography",
        "detailsmatter",
        "texturestudy",
        "minimalstill",
        "objectstudy",
        "quietdetails",
    ],
    ("sport", "cinematic"): [
        "sportsphotography",
        "actionshot",
        "movementstudy",
        "athleticmoment",
        "dynamicframe",
    ],
}

_DEFAULT_POOL = [
    "photoofthemoment",
    "visualstory",
    "everydaymagic",
    "softaesthetic",
    "curatedfeed",
    "momentcaptured",
    "lightandmood",
    "authenticvibes",
    "stillframe",
    "editorialfeel",
]


def normalize_hashtag_mode(mode: str | None) -> str:
    m = (mode or "none").strip().lower()
    return m if m in VALID_MODES else "none"


def _normalize_tag(tag: str) -> str:
    t = re.sub(r"[^a-zA-Z0-9_]", "", tag.strip().lstrip("#").lower())
    return t if len(t) >= 3 else ""


def _dedupe(tags: Iterable[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for raw in tags:
        t = _normalize_tag(raw)
        if not t or t in seen or t in _BANNED:
            continue
        seen.add(t)
        out.append(t)
    return out


def _pick_tags(pool: list[str], seed: str, count: int) -> list[str]:
    clean = _dedupe(pool)
    if not clean:
        return []
    n = len(clean)
    h = int(hashlib.md5(seed.encode()).hexdigest()[:8], 16)
    indices: list[int] = []
    i = 0
    while len(indices) < count and i < n * 3:
        idx = (h + i * 11) % n
        if idx not in indices:
            indices.append(idx)
        i += 1
    return [clean[j] for j in indices[:count]]


def suggest_hashtags(
    *,
    style_id: str,
    category: str = "lifestyle",
    artistic_direction: str = "",
    mode: str = "discreet",
    location_hint: str = "",
) -> list[str]:
    mode = normalize_hashtag_mode(mode)
    if mode == "none":
        return []

    lo, hi = _LIMITS[mode]
    cat = (category or "lifestyle").lower()
    if cat not in (
        "portrait",
        "selfie",
        "animal",
        "landscape",
        "lifestyle",
        "sport",
        "detail",
    ):
        cat = "lifestyle"

    family = _style_family(style_id, artistic_direction)
    pool = (
        _HASHTAG_BANK.get((cat, family))
        or _HASHTAG_BANK.get((cat, "editorial"))
        or _DEFAULT_POOL
    )

    extra: list[str] = []
    loc = (location_hint or "").strip().lower()
    if loc:
        slug = re.sub(r"[^a-z0-9]+", "", loc)[:24]
        if len(slug) >= 3 and slug not in _BANNED:
            extra.append(slug)

    seed = f"{cat}|{family}|{style_id}|{mode}|{loc}"
    target = hi if mode == "discovery" else (lo + hi) // 2
    merged = _dedupe([*extra, *pool])
    picked = _pick_tags(merged, seed, target)
    return picked[:hi]
