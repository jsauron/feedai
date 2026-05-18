from __future__ import annotations

import logging
import os

from openai import AsyncOpenAI

logger = logging.getLogger(__name__)


async def check_openai_connection() -> dict:
    key = os.getenv("OPENAI_API_KEY", "").strip()
    if not key:
        return {
            "ok": False,
            "configured": False,
            "reason": "OPENAI_API_KEY absente du fichier backend/.env",
        }

    if not key.startswith("sk-"):
        return {
            "ok": False,
            "configured": True,
            "reason": "Clé API invalide (doit commencer par sk-)",
        }

    try:
        client = AsyncOpenAI(api_key=key)
        await client.models.list()
        return {
            "ok": True,
            "configured": True,
            "reason": "Connexion OpenAI OK",
        }
    except Exception:
        logger.exception("OpenAI health check failed")
        return {
            "ok": False,
            "configured": True,
            "reason": "Connexion OpenAI échouée. Vérifie la clé API et la facturation côté serveur.",
        }
