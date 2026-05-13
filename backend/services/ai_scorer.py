# RÈGLE ÉTHIQUE FONDAMENTALE :
# Ce service analyse UNIQUEMENT la qualité esthétique.
# Aucune modification du corps ou du visage.

from __future__ import annotations

import base64
import json
import os

from openai import AsyncOpenAI

SCORING_PROMPT = """
Tu es un directeur artistique expert en photographie Instagram.
Analyse cette photo et retourne UNIQUEMENT un JSON avec ces scores (0-100) :
{
  "sharpness": int,
  "exposure": int,
  "composition": int,
  "aesthetic": int,
  "naturalness": int,
  "overall": int,
  "category": string,
  "reject": boolean,
  "reason": string
}
category: "portrait" | "landscape" | "lifestyle" | "sport" | "detail" | "selfie"
Ne modifie JAMAIS l'apparence physique des personnes dans tes analyses.
"""


async def score_with_openai(image_bytes: bytes) -> dict:
    client = AsyncOpenAI(api_key=os.environ["OPENAI_API_KEY"])
    b64 = base64.b64encode(image_bytes).decode("utf-8")
    response = await client.chat.completions.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": SCORING_PROMPT},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "Analyse cette photo."},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}},
                ],
            },
        ],
        max_tokens=300,
    )
    raw = response.choices[0].message.content or "{}"
    start = raw.find("{")
    end = raw.rfind("}") + 1
    return json.loads(raw[start:end])
