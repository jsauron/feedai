from __future__ import annotations

import logging
import os
from typing import Any, Optional

import httpx
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

logger = logging.getLogger("feedai.auth")

_bearer = HTTPBearer(auto_error=False)


def _auth_required() -> bool:
    return os.getenv("REQUIRE_API_AUTH", "true").strip().lower() in ("1", "true", "yes")


async def fetch_supabase_user(token: str) -> Optional[dict[str, Any]]:
    base = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    anon = os.getenv("SUPABASE_ANON_KEY", "").strip()
    if not base or not anon:
        logger.warning("REQUIRE_API_AUTH actif mais SUPABASE_URL / SUPABASE_ANON_KEY manquants")
        return False

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            res = await client.get(
                f"{base}/auth/v1/user",
                headers={
                    "Authorization": f"Bearer {token}",
                    "apikey": anon,
                },
            )
            if res.status_code != 200:
                return None
            payload = res.json()
            if not isinstance(payload, dict):
                return None
            return payload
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
