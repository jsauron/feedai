from __future__ import annotations

import logging
from typing import Any, Optional

import httpx
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from core.config import get_settings
from services.supabase import fetch_user

logger = logging.getLogger("feedai.auth")

_bearer = HTTPBearer(auto_error=False)


def _auth_required() -> bool:
    return get_settings().require_api_auth


async def fetch_supabase_user(token: str) -> Optional[dict[str, Any] | bool]:
    settings = get_settings()
    if not settings.supabase_auth_configured:
        logger.warning("REQUIRE_API_AUTH actif mais SUPABASE_URL / SUPABASE_ANON_KEY manquants")
        return False

    try:
        return await fetch_user(token)
    except httpx.HTTPError:
        logger.exception("échec vérification JWT Supabase")
        return False


async def require_api_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
) -> Optional[str]:
    """Retourne user_id si auth requise, sinon None (mode dev local)."""
    if not _auth_required():
        return None

    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Connexion requise. Connecte-toi dans l’app puis réessaie.",
        )

    token = credentials.credentials
    user = await fetch_supabase_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Session expirée ou invalide.")

    user_id = user.get("id")
    if not isinstance(user_id, str) or not user_id:
        raise HTTPException(status_code=401, detail="Session invalide.")

    return user_id


async def require_api_user_payload(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
) -> Optional[dict[str, Any]]:
    if not _auth_required():
        return None

    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=401,
            detail="Connexion requise. Connecte-toi dans l’app puis réessaie.",
        )

    user = await fetch_supabase_user(credentials.credentials)
    if not user:
        raise HTTPException(status_code=401, detail="Session expirée ou invalide.")
    return user
