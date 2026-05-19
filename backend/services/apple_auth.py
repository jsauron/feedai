from __future__ import annotations

import time
from typing import Literal

import httpx

from core.config import Settings, get_settings

APPLE_TOKEN_URL = "https://appleid.apple.com/auth/token"
APPLE_REVOKE_URL = "https://appleid.apple.com/auth/revoke"


def build_apple_client_secret(settings: Settings | None = None) -> str:
    settings = settings or get_settings()
    try:
        import jwt
    except ImportError as exc:  # pragma: no cover - dependency installed in production
        raise RuntimeError("PyJWT is required for Apple token revocation") from exc

    now = int(time.time())
    return jwt.encode(
        {
            "iss": settings.apple_team_id,
            "iat": now,
            "exp": now + 60 * 60,
            "aud": "https://appleid.apple.com",
            "sub": settings.apple_client_id,
        },
        settings.apple_private_key,
        algorithm="ES256",
        headers={"kid": settings.apple_key_id},
    )


async def exchange_apple_authorization_code(
    client: httpx.AsyncClient,
    authorization_code: str,
    *,
    settings: Settings | None = None,
) -> dict[str, str]:
    settings = settings or get_settings()
    client_secret = build_apple_client_secret(settings)
    res = await client.post(
        APPLE_TOKEN_URL,
        data={
            "client_id": settings.apple_client_id,
            "client_secret": client_secret,
            "code": authorization_code,
            "grant_type": "authorization_code",
        },
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    if res.status_code >= 400:
        raise RuntimeError(f"Apple token exchange failed status={res.status_code}")

    payload = res.json()
    if not isinstance(payload, dict):
        raise RuntimeError("Apple token exchange returned an invalid payload")
    return {k: v for k, v in payload.items() if isinstance(v, str)}


async def revoke_apple_token(
    client: httpx.AsyncClient,
    token: str,
    *,
    token_type_hint: Literal["access_token", "refresh_token"],
    settings: Settings | None = None,
) -> None:
    settings = settings or get_settings()
    client_secret = build_apple_client_secret(settings)
    res = await client.post(
        APPLE_REVOKE_URL,
        data={
            "client_id": settings.apple_client_id,
            "client_secret": client_secret,
            "token": token,
            "token_type_hint": token_type_hint,
        },
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    if res.status_code >= 400:
        raise RuntimeError(f"Apple token revoke failed status={res.status_code}")


async def revoke_apple_authorization_code(
    client: httpx.AsyncClient,
    authorization_code: str,
    *,
    settings: Settings | None = None,
) -> None:
    settings = settings or get_settings()
    if not settings.apple_revoke_configured:
        raise RuntimeError("Apple token revocation is not configured")

    tokens = await exchange_apple_authorization_code(
        client,
        authorization_code,
        settings=settings,
    )
    refresh_token = tokens.get("refresh_token")
    access_token = tokens.get("access_token")
    if refresh_token:
        await revoke_apple_token(
            client,
            refresh_token,
            token_type_hint="refresh_token",
            settings=settings,
        )
        return
    if access_token:
        await revoke_apple_token(
            client,
            access_token,
            token_type_hint="access_token",
            settings=settings,
        )
        return
    raise RuntimeError("Apple token exchange did not return a revocable token")
