# RÈGLE ÉTHIQUE FONDAMENTALE :
# Ce service analyse UNIQUEMENT la qualité esthétique.
# Aucune modification du corps ou du visage.

from __future__ import annotations

import asyncio
import base64
import json

SCORING_TIMEOUT_SEC = 45.0

from services.feed_prompts import SCORING_SYSTEM_PROMPT, build_scoring_user_message
from services.image_tokens import resize_for_openai
from services.openai_client import create_openai_client


async def score_with_openai(
    image_bytes: bytes,
    style_id: str = "natural_editorial",
    artistic_direction: str = "",
) -> dict:
    client = create_openai_client(timeout=SCORING_TIMEOUT_SEC)
    compact = resize_for_openai(image_bytes)
    b64 = base64.b64encode(compact).decode("utf-8")
    response = await asyncio.wait_for(
        client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": SCORING_SYSTEM_PROMPT},
            {
                "role": "user",
                "content": [
                    {
                        "type": "text",
                        "text": build_scoring_user_message(style_id, artistic_direction),
                    },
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
        max_tokens=140,
        temperature=0.2,
        ),
        timeout=SCORING_TIMEOUT_SEC,
    )
    raw = response.choices[0].message.content or "{}"
    start = raw.find("{")
    end = raw.rfind("}") + 1
    return json.loads(raw[start:end])
