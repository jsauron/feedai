"""
Légendes Instagram locales — ton naturel (post réel), pas copy stratégie / agence.
"""

from __future__ import annotations

import hashlib
import re
from typing import Sequence

_STYLE_FAMILY: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"editorial|bw|monochrome|argentique", re.I), "editorial"),
    (re.compile(r"fashion|mode|runway|vogue", re.I), "fashion"),
    (re.compile(r"minimal|parisian|kinfolk|beige", re.I), "minimal"),
    (re.compile(r"luxury|soft|gold|champagne", re.I), "luxury"),
    (re.compile(r"natural|cinematic|film", re.I), "cinematic"),
    (re.compile(r"summer|europe|mediterr", re.I), "summer"),
    (re.compile(r"vintage|retro|polaroid|instant", re.I), "retro"),
]


def _style_family(style_id: str, artistic_direction: str) -> str:
    blob = f"{style_id} {artistic_direction}"
    for pattern, family in _STYLE_FAMILY:
        if pattern.search(blob):
            return family
    return "editorial"


def _pick_three(pool: Sequence[str], seed: int) -> list[str]:
    if len(pool) <= 3:
        return list(pool)[:3]
    n = len(pool)
    indices = [(seed + i * 7) % n for i in range(3)]
    seen: set[int] = set()
    out: list[str] = []
    for idx in indices:
        if idx not in seen:
            seen.add(idx)
            out.append(pool[idx])
    i = 0
    while len(out) < 3:
        if i not in seen:
            seen.add(i)
            out.append(pool[i])
        i += 1
    return out[:3]


# Banques : ce que quelqu'un écrirait sous sa photo (pas de méta « publication / feed »)
_CAPTION_BANK: dict[tuple[str, str], list[str]] = {
    ("portrait", "editorial"): [
        "La lumière du soir suffisait.",
        "Rien de prévu, tout de juste.",
        "Ce regard-là, ce jour-là.",
        "Silence et contre-jour.",
        "Calme avant de sortir.",
    ],
    ("portrait", "fashion"): [
        "Noir simple, ligne nette.",
        "Le tailleur et la lumière.",
        "Tenue du jour, sans commentaire.",
        "Volume et ombre douce.",
        "Portrait avant la soirée.",
    ],
    ("portrait", "luxury"): [
        "Dimanche en lumière dorée.",
        "Peu de mots, beaucoup de calme.",
        "Élégance sans effort.",
        "Un café, une fenêtre, ce moment.",
        "Présent, tout simplement.",
    ],
    ("portrait", "minimal"): [
        "Matin clair, esprit léger.",
        "Beige, doux, lent.",
        "Rien d'urgent aujourd'hui.",
        "La simplicité suffit.",
        "Un instant de plus.",
    ],
    ("selfie", "editorial"): [
        "Bonjour depuis ici.",
        "Mood du moment.",
        "Un peu de soleil sur le visage.",
        "Selfie avant de partir.",
        "Ça va, aujourd'hui.",
    ],
    ("selfie", "luxury"): [
        "Prêt pour la soirée.",
        "Lumière douce, bonne humeur.",
        "Un détail, un sourire.",
        "Routine du matin.",
        "Ici et maintenant.",
    ],
    ("landscape", "editorial"): [
        "Quelque part entre ciel et mer.",
        "Horizon large, tête légère.",
        "Le vent faisait le reste.",
        "Fin de journée comme on les aime.",
        "Respirer un peu.",
    ],
    ("landscape", "cinematic"): [
        "Golden hour, rien de plus.",
        "Couleurs de fin de tournée.",
        "Le monde en grand angle.",
        "Chaleur sur la ligne d'horizon.",
        "Un plan large pour finir la journée.",
    ],
    ("landscape", "summer"): [
        "Sel, soleil, pause.",
        "Bleu chaud et peau salée.",
        "L'été qu'on garde en tête.",
        "Mer calme, esprit léger.",
        "Vacances dans une image.",
    ],
    ("lifestyle", "minimal"): [
        "Petit matin, grand calme.",
        "Tasse chaude, esprit léger.",
        "Slow, mais pas ennuyeux.",
        "Détail du quotidien.",
        "Rien de spécial — et c'est bien.",
    ],
    ("lifestyle", "luxury"): [
        "Art de vivre, version simple.",
        "Un bouquet, une lumière.",
        "Douceur du quotidien.",
        "Chaque détail compte.",
        "Moment volé entre deux rendez-vous.",
    ],
    ("lifestyle", "retro"): [
        "Comme une vieille photo.",
        "Souvenir en couleurs douces.",
        "Été 98 dans la tête.",
        "Flash doux, cœur léger.",
        "Pellicule et hasard.",
    ],
    ("animal", "editorial"): [
        "Le vrai star du jour.",
        "Compagnon de route.",
        "Regard qui dit tout.",
        "Quatre pattes, zéro stress.",
        "Avec lui, tout va mieux.",
    ],
    ("sport", "cinematic"): [
        "Encore une foulée.",
        "Énergie du matin.",
        "Corps en mouvement, tête claire.",
        "Sueur et ciel ouvert.",
        "Après l'effort, le calme.",
    ],
    ("detail", "minimal"): [
        "Texture et lumière.",
        "Gros plan, petit plaisir.",
        "Le détail qui fait la photo.",
        "Main, objet, ombre.",
        "Rien que ça.",
    ],
}

_DEFAULT_BANK: list[str] = [
    "Un moment à garder.",
    "Ici, maintenant.",
    "Ça méritait une photo.",
    "Lumière parfaite, hasard heureux.",
    "Simple comme ça.",
]


def generate_local_captions(
    *,
    style_name: str,
    style_id: str,
    artistic_direction: str = "",
    category: str = "lifestyle",
    score_reason: str = "",
    image_bytes: bytes | None = None,
    tone: str = "mood",
    caption_category: str = "ambiance",
) -> list[str]:
    _ = style_name  # ambiguïté via style_id / artistic_direction uniquement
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
        _CAPTION_BANK.get((cat, family))
        or _CAPTION_BANK.get((cat, "editorial"))
        or _DEFAULT_BANK
    )

    seed_src = f"{cat}|{family}|{style_id}|{score_reason}|{artistic_direction}"
    if image_bytes:
        seed_src += hashlib.sha256(image_bytes).hexdigest()[:12]
    seed = int(hashlib.md5(seed_src.encode()).hexdigest()[:8], 16)

    from services.caption_tone import apply_tone_to_captions

    picked = _pick_three(pool, seed)
    return apply_tone_to_captions(
        picked, tone, category=cat, caption_category=caption_category
    )
