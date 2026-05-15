from __future__ import annotations

import logging
import os
from typing import Optional

import httpx
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

logger = logging.getLogger("feedai.auth")

_bearer = HTTPBearer(auto_error=False)


def _auth_required() -> bool:
    return os.getenv("REQUIRE_API_AUTH", "false").strip().lower() in ("1", "true", "yes")


async def verify_supabase_token(token: str) -> bool:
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
            return res.status_code == 200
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
    if not await verify_supabase_token(token):
        raise HTTPException(status_code=401, detail="Session expirée ou invalide.")

    return token
