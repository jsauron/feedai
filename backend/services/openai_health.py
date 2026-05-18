from __future__ import annotations

import logging

from core.config import get_settings
from services.openai_client import create_openai_client

logger = logging.getLogger(__name__)


async def check_openai_connection() -> dict:
    key = get_settings().openai_api_key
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
        client = create_openai_client(api_key=key, timeout=15.0)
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
