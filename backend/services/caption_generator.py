from __future__ import annotations

import base64
import json
import logging

from services.ai_router import AiTask, should_use_openai
from services.caption_category import category_system_addon, normalize_category
from services.caption_tone import apply_tone_to_captions, max_chars_for_tone, normalize_tone, tone_system_addon
from services.feed_prompts import CAPTION_SYSTEM_PROMPT, build_caption_user_message
from services.caption_sanitize import filter_captions, looks_like_meta_caption
from services.local_captions import generate_local_captions

logger = logging.getLogger("feedai.captions")


async def generate_captions(
    image_bytes: bytes,
    *,
    style_name: str,
    style_id: str,
    artistic_direction: str = "",
    category: str = "lifestyle",
    score_reason: str = "",
    tone: str = "mood",
    caption_category: str = "ambiance",
    slot_index: int | None = None,
    slot_kind: str = "",
    force_ai: bool = False,
) -> list[str]:
    tone = normalize_tone(tone)
    caption_category = normalize_category(caption_category)
    local = generate_local_captions(
        style_name=style_name,
        style_id=style_id,
        artistic_direction=artistic_direction,
        category=category,
        score_reason=score_reason,
        image_bytes=image_bytes,
        tone=tone,
        caption_category=caption_category,
    )
    local = filter_captions(local) or local

    if not should_use_openai(AiTask.CAPTIONS, force=force_ai):
        logger.debug("captions: local (force_ai=%s)", force_ai)
        return local[:3] if local else _fallback_captions(category, tone=tone)

    from services.image_tokens import resize_for_openai

    compact = resize_for_openai(image_bytes)
    b64 = base64.b64encode(compact).decode("utf-8")
    context = build_caption_user_message(
        style_name=style_name,
        style_id=style_id,
        artistic_direction=artistic_direction,
        category=category,
        score_reason=score_reason,
        tone=tone,
        caption_category=caption_category,
        slot_index=slot_index,
        slot_kind=slot_kind,
    )
    max_chars = max_chars_for_tone(tone)
    system = (
        CAPTION_SYSTEM_PROMPT.replace("Max 110 caractères", f"Max {max_chars} caractères")
        + tone_system_addon(tone)
        + category_system_addon(caption_category)
    )

    try:
        import os
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=os.environ["OPENAI_API_KEY"])
        response = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": system},
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": context},
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/jpeg;base64,{b64}",
                                "detail": "low",
                            },
                        },
                    ],
                },
            ],
            max_tokens=200,
            temperature=0.85,
        )
        raw = response.choices[0].message.content or "{}"
        start = raw.find("{")
        end = raw.rfind("}") + 1
        data = json.loads(raw[start:end])
        captions = data.get("captions", [])
        if isinstance(captions, list) and len(captions) >= 1:
            cleaned = apply_tone_to_captions(
                filter_captions([str(c).strip() for c in captions if str(c).strip()]),
                tone,
                category=category,
                caption_category=caption_category,
            )
            if len(cleaned) >= 2:
                logger.debug("captions: OpenAI")
                while len(cleaned) < 3 and local:
                    cleaned.append(local[len(cleaned) % len(local)])
                return cleaned[:3]
            if cleaned and not looks_like_meta_caption(cleaned[0]):
                logger.debug("captions: OpenAI partial, padded local")
                out = cleaned[:]
                for line in local:
                    if len(out) >= 3:
                        break
                    if line not in out:
                        out.append(line)
                return out[:3]
    except Exception:
        logger.exception("caption generation failed, using local bank")

    return local[:3] if local else _fallback_captions(category, tone=tone)


def _fallback_captions(category: str, *, tone: str = "mood") -> list[str]:
    cat = (category or "lifestyle").lower()
    if cat == "landscape":
        raw = ["Horizon large, tête légère.", "Fin de journée calme.", "Un moment dehors."]
    elif cat in ("portrait", "selfie"):
        raw = ["Ce moment-là.", "Lumière douce, bonne humeur.", "Ici, maintenant."]
    else:
        raw = ["Un moment à garder.", "Simple comme ça.", "Ça méritait une photo."]
    return apply_tone_to_captions(raw, tone, category=cat)