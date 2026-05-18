"""
Moteur de retouche professionnelle FeedAI — local, déterministe, styles + direction artistique.
Chaque photo : analyse → preset adapté → étalonnage couleur → N&B optionnel en fin de chaîne.
"""

from __future__ import annotations

import hashlib
import io
import logging
import os
from dataclasses import replace
from typing import Any

import numpy as np
from PIL import Image

from services.art_director import apply_art_direction
from services.mono_selection import (
    analyze_image_traits,
    parse_mono_intent,
    should_apply_monochrome,
)
from services.photo_grade_adaptation import adapt_preset_for_image, grade_strength_for_image
from services.retouch_prompts import (
    RETOUCH_ADVISOR_SYSTEM_PROMPT,
    build_retouch_advisor_user_message,
)
from services.style_directions import resolve_artistic_direction
from services.style_migration import resolve_style_id
from services.style_presets import StylePreset, get_style_preset

logger = logging.getLogger("feedai.retouch")

_LUMA = np.array([0.299, 0.587, 0.114], dtype=np.float32)


def parse_direction_hints(user_artistic_direction: str) -> dict[str, Any]:
    """Heuristiques à partir du brief utilisateur uniquement (pas le texte preset intégré)."""
    text = (user_artistic_direction or "").strip()
    if not text:
        return {"force_monochrome": False, "force_all": False, "prefer_mix": False, "force_color": False}

    mono_intent = parse_mono_intent(text)
    extra: dict[str, Any] = {
        "force_monochrome": mono_intent["force_all"],
        "force_all": mono_intent["force_all"],
        "prefer_mix": mono_intent["prefer_mix"],
        "force_color": mono_intent["force_color"],
    }

    lower = text.lower()
    if any(w in lower for w in ("kinfolk", "crème", "creme", "beige", "doré", "dore", "warm")):
        extra["warmth_delta"] = 0.08
    if any(w in lower for w in ("froid", "bleus", "blue", "argent", "silver")):
        extra["warmth_delta"] = -0.06
    if any(w in lower for w in ("contraste", "contrast", "dramatique", "moody", "éditorial", "editorial")):
        extra["contrast_delta"] = 0.08
    if any(w in lower for w in ("doux", "soft", "léger", "leger", "pastel")):
        extra["contrast_delta"] = -0.05
        extra["brightness_delta"] = 0.04
    if any(w in lower for w in ("grain", "film", "analog", "argentique")):
        extra["grain_delta"] = 0.03
    if any(w in lower for w in ("polaroid", "jetable", "disposable", "instant", "y2k", "90s", "98")):
        extra["grain_delta"] = 0.04
        extra["fade_delta"] = 0.03
        extra["warmth_delta"] = 0.05
    if any(w in lower for w in ("vignette", "vignett")):
        extra["vignette_delta"] = 0.08

    return extra


def _merge_preset_with_hints(preset: StylePreset, hints: dict[str, Any]) -> StylePreset:
    if not hints:
        return preset

    return replace(
        preset,
        monochrome=False,
        brightness=preset.brightness + float(hints.get("brightness_delta", 0)),
        contrast=preset.contrast + float(hints.get("contrast_delta", 0)),
        saturation=preset.saturation + float(hints.get("saturation_delta", 0)),
        warmth=preset.warmth + float(hints.get("warmth_delta", 0)),
        grain=min(0.12, preset.grain + float(hints.get("grain_delta", 0))),
        vignette=min(0.25, preset.vignette + float(hints.get("vignette_delta", 0))),
        fade=min(0.22, preset.fade + float(hints.get("fade_delta", 0))),
    )


async def _advise_preset_with_ai_async(
    preset: StylePreset,
    style_id: str,
    artistic_direction: str,
    category: str,
    traits: dict[str, Any] | None = None,
) -> StylePreset:
    from services.ai_router import AiTask, should_use_openai

    if not should_use_openai(AiTask.RETOUCH_ADVISOR) or not artistic_direction.strip():
        return preset

    try:
        import json

        from services.openai_client import create_openai_client

        api_key = os.getenv("OPENAI_API_KEY", "").strip()
        client = create_openai_client(api_key=api_key)
        response = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": RETOUCH_ADVISOR_SYSTEM_PROMPT},
                {
                    "role": "user",
                    "content": build_retouch_advisor_user_message(
                        style_id, artistic_direction, category, traits
                    ),
                },
            ],
            max_tokens=200,
            temperature=0.2,
        )
        raw = response.choices[0].message.content or "{}"
        start = raw.find("{")
        end = raw.rfind("}") + 1
        data = json.loads(raw[start:end])

        def _blend(key: str, lo: float, hi: float) -> float:
            raw = float(data.get(key, getattr(preset, key)))
            blended = getattr(preset, key) * 0.55 + raw * 0.45
            return max(lo, min(hi, blended))

        return replace(
            preset,
            monochrome=False,
            brightness=_blend("brightness", -0.28, 0.28),
            contrast=_blend("contrast", -0.12, 0.45),
            saturation=_blend("saturation", -1.0, 0.4),
            warmth=_blend("warmth", -0.35, 0.45),
            highlights=_blend("highlights", -0.5, 0.22),
            shadows=_blend("shadows", -0.4, 0.4),
            grain=min(0.14, _blend("grain", 0.0, 0.14)),
            vignette=min(0.3, _blend("vignette", 0.0, 0.3)),
        )
    except Exception:
        logger.exception("retouch AI advisor failed, using preset only")
        return preset


def _tone_curve(arr: np.ndarray, shadows: float, highlights: float, strength: float = 1.55) -> np.ndarray:
    lum = np.mean(arr, axis=-1, keepdims=True)
    shadow_mask = np.clip(1.0 - lum * 2.2, 0.0, 1.0)
    highlight_mask = np.clip((lum - 0.45) * 2.2, 0.0, 1.0)

    if shadows > 0:
        arr = np.clip(arr + shadows * shadow_mask * 0.14 * strength, 0.0, 1.0)
    elif shadows < 0:
        arr = np.clip(arr * (1.0 + shadows * 0.35 * shadow_mask * strength), 0.0, 1.0)

    if highlights < 0:
        arr = np.clip(arr * (1.0 + highlights * 0.45 * highlight_mask * strength), 0.0, 1.0)
    elif highlights > 0:
        arr = np.clip(arr + highlights * highlight_mask * 0.08 * strength, 0.0, 1.0)

    return arr


def _teal_orange_grade(arr: np.ndarray) -> np.ndarray:
    lum = np.mean(arr, axis=-1, keepdims=True)
    shadow_mask = np.clip(1.0 - lum * 1.8, 0.0, 1.0)[..., 0]
    mid_mask = np.clip(1.0 - np.abs(lum - 0.45) * 2.5, 0.0, 1.0)[..., 0]
    out = arr.copy()
    out[..., 2] = np.clip(out[..., 2] + shadow_mask * 0.06, 0.0, 1.0)
    out[..., 0] = np.clip(out[..., 0] + mid_mask * 0.05, 0.0, 1.0)
    out[..., 1] = np.clip(out[..., 1] + mid_mask * 0.02, 0.0, 1.0)
    return out


def _editorial_monochrome_from_graded(
    arr: np.ndarray, preset: StylePreset, strength: float
) -> np.ndarray:
    """Convertit en N&B après étalonnage couleur (workflow pro)."""
    lum = np.tensordot(arr, _LUMA, axes=([2], [0]))
    lum = np.clip(lum, 0.0, 1.0)

    lum = np.clip((lum - 0.5) * (1.0 + 0.28 * preset.contrast * strength) + 0.5, 0.0, 1.0)
    mid_mask = 1.0 - np.abs(lum - 0.5) * 2.0
    lum = lum + (lum - 0.5) * mid_mask * 0.14 * strength
    lum = np.clip(lum, 0.0, 1.0)

    out = np.stack([lum, lum, lum], axis=-1)
    if preset.warmth > 0.02:
        out[..., 0] = np.clip(out[..., 0] + preset.warmth * 0.05 * strength, 0.0, 1.0)
        out[..., 2] = np.clip(out[..., 2] - preset.warmth * 0.04 * strength, 0.0, 1.0)
    elif preset.warmth < -0.02:
        out[..., 2] = np.clip(out[..., 2] + abs(preset.warmth) * 0.05 * strength, 0.0, 1.0)
    return out


def _apply_vignette(arr: np.ndarray, amount: float) -> np.ndarray:
    if amount <= 0.01:
        return arr
    h, w = arr.shape[:2]
    y = np.linspace(-1.0, 1.0, h, dtype=np.float32)
    x = np.linspace(-1.0, 1.0, w, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    dist = np.sqrt(xx * xx + yy * yy)
    mask = np.clip(1.0 - dist * amount * 0.85, 0.55, 1.0)[..., np.newaxis]
    return np.clip(arr * mask, 0.0, 1.0)


def _apply_adaptive_tone(
    arr: np.ndarray, traits: dict[str, float | str], strength: float
) -> np.ndarray:
    """Correction tonale ciblée ombres / hautes lumières selon l'histogramme de la photo."""
    gray = np.mean(arr, axis=-1)
    lum_p5 = float(traits.get("lum_p5", 0.1))
    lum_p95 = float(traits.get("lum_p95", 0.9))

    shadow_mask = np.clip(1.0 - gray * 2.4, 0.0, 1.0)[..., np.newaxis]
    highlight_mask = np.clip((gray - 0.52) * 2.2, 0.0, 1.0)[..., np.newaxis]

    out = arr
    if lum_p5 < 0.10:
        lift = min(0.14, (0.10 - lum_p5) * 0.9 * strength)
        out = np.clip(out + shadow_mask * lift, 0.0, 1.0)
    if lum_p95 > 0.90:
        cut = min(0.12, (lum_p95 - 0.90) * 0.8 * strength)
        out = np.clip(out - highlight_mask * cut, 0.0, 1.0)
    return out


def _apply_color_grade(
    arr: np.ndarray,
    preset: StylePreset,
    strength: float = 1.55,
    *,
    style_id: str | None = None,
) -> np.ndarray:
    out = arr.astype(np.float32)
    ch_axis = -1

    out = np.clip(out + preset.brightness * 0.16 * strength, 0.0, 1.0)
    contrast = preset.contrast * strength
    out = np.clip((out - 0.5) * (1.0 + contrast) + 0.5, 0.0, 1.0)

    gray = np.mean(out, axis=ch_axis, keepdims=True)
    sat = preset.saturation
    if sat <= -0.85:
        sat_factor = max(0.02, 1.0 + sat)
    else:
        sat_factor = max(0.05, 1.0 + sat * strength)
    out = np.clip(gray + (out - gray) * sat_factor, 0.0, 1.0)

    out[..., 0] = np.clip(out[..., 0] + preset.warmth * 0.12 * strength, 0.0, 1.0)
    out[..., 2] = np.clip(out[..., 2] - preset.warmth * 0.1 * strength, 0.0, 1.0)

    out = _tone_curve(out, preset.shadows, preset.highlights, strength)

    if preset.teal_orange:
        out = _teal_orange_grade(out)

    if preset.fade > 0.01:
        fade_lift = 0.08 + preset.fade * 0.14 * strength
        out = np.clip(out * (1.0 - preset.fade * 0.35 * strength) + fade_lift, 0.0, 1.0)

    if style_id:
        from services.split_toning import apply_split_toning

        out = apply_split_toning(out, style_id, strength)

    return out


def _finish_grade(
    arr: np.ndarray, preset: StylePreset, strength: float, *, seed: int
) -> np.ndarray:
    if preset.grain > 0.005:
        rng = np.random.default_rng(seed)
        noise = rng.normal(0.0, preset.grain * 0.05 * strength, arr.shape).astype(np.float32)
        arr = np.clip(arr + noise, 0.0, 1.0)
    return _apply_vignette(arr, preset.vignette)


def _advise_preset_with_ai(
    preset: StylePreset,
    style_id: str,
    artistic_direction: str,
    category: str,
    traits: dict[str, Any] | None = None,
) -> StylePreset:
    import asyncio

    try:
        return asyncio.run(
            _advise_preset_with_ai_async(
                preset, style_id, artistic_direction, category, traits
            )
        )
    except RuntimeError:
        return preset


def _build_style_preset(
    image_bytes: bytes,
    style_id: str,
    artistic_direction: str,
    category: str,
    *,
    user_artistic_direction: str = "",
) -> tuple[StylePreset, dict[str, float | str], float, bool]:
    """Preset + métadonnées (adaptation expo limitée, pas de conseiller IA)."""
    style_id = resolve_style_id(style_id)
    traits = analyze_image_traits(image_bytes)
    grade_category = category if category and category != "lifestyle" else str(traits["category"])

    preset_direction = artistic_direction or resolve_artistic_direction(style_id, "")
    hints = parse_direction_hints(user_artistic_direction)
    preset = get_style_preset(style_id)
    preset = _merge_preset_with_hints(preset, hints)
    preset = apply_art_direction(preset, style_id, preset_direction, grade_category)
    preset = adapt_preset_for_image(
        preset, traits, category=grade_category, style_id=style_id
    )

    use_mono = should_apply_monochrome(
        image_bytes,
        style_id,
        user_artistic_direction=user_artistic_direction,
        category=grade_category,
        hints=hints,
    )
    strength = grade_strength_for_image(traits)
    return preset, traits, strength, use_mono


def apply_professional_retouch(
    image_bytes: bytes,
    style_id: str,
    artistic_direction: str = "",
    category: str = "lifestyle",
    grade_intensity: float = 0.85,
    *,
    preview_mode: bool = False,
) -> bytes:
    """
    Pipeline unifié (aperçu = export) :
    LUT style → correction expo limitée → protection peau → blend intensité.
    """
    _ = preview_mode
    from services.lut_engine import apply_3d_lut, blend_images, grade_blend_amount
    from services.lut_files import load_style_lut
    from services.photo_grade_adaptation import apply_post_lut_exposure
    from services.skin_protection import apply_skin_tone_protection

    style_id = resolve_style_id(style_id)
    preset_direction = resolve_artistic_direction(style_id, "")
    user_direction = (artistic_direction or "").strip()
    if user_direction == preset_direction.strip():
        user_direction = ""
    preset, traits, strength, use_mono = _build_style_preset(
        image_bytes,
        style_id,
        preset_direction,
        category,
        user_artistic_direction=user_direction,
    )
    amount = grade_blend_amount(grade_intensity, traits)
    seed = int(hashlib.sha256(image_bytes).hexdigest()[:8], 16)

    with Image.open(io.BytesIO(image_bytes)) as img:
        rgb = img.convert("RGB")
        arr = np.asarray(rgb, dtype=np.float32) / 255.0

        lut = load_style_lut(style_id, preset, strength)
        full_grade = apply_3d_lut(arr, lut)
        full_grade = apply_post_lut_exposure(full_grade, traits)
        full_grade = apply_skin_tone_protection(arr, full_grade, strength=0.5)

        if use_mono:
            full_grade = _editorial_monochrome_from_graded(full_grade, preset, strength)

        full_grade = _finish_grade(full_grade, preset, strength, seed=seed)
        graded = blend_images(arr, full_grade, amount)
        out_img = Image.fromarray((graded * 255.0).astype(np.uint8), mode="RGB")

        buf = io.BytesIO()
        out_img.save(buf, format="JPEG", quality=92, optimize=True)
        logger.debug(
            "retouch style=%s mono=%s amount=%.2f strength=%.2f lum=%.2f",
            style_id,
            use_mono,
            amount,
            strength,
            float(traits.get("mean_lum", 0)),
        )
        return buf.getvalue()
