from __future__ import annotations

from typing import Any, Optional

import httpx

from core.config import Settings, get_settings


def anon_headers(settings: Settings | None = None, *, token: str | None = None) -> dict[str, str]:
    settings = settings or get_settings()
    headers = {"apikey": settings.supabase_anon_key}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def service_headers(settings: Settings | None = None) -> dict[str, str]:
    settings = settings or get_settings()
    return {
        "apikey": settings.supabase_service_role_key,
        "Authorization": f"Bearer {settings.supabase_service_role_key}",
        "Content-Type": "application/json",
    }


async def fetch_user(token: str, *, timeout: float = 8.0) -> Optional[dict[str, Any] | bool]:
    settings = get_settings()
    if not settings.supabase_auth_configured:
        return False

    async with httpx.AsyncClient(timeout=timeout) as client:
        res = await client.get(
            f"{settings.supabase_url}/auth/v1/user",
            headers=anon_headers(settings, token=token),
        )
        if res.status_code != 200:
            return None
        payload = res.json()
        if not isinstance(payload, dict):
            return None
        return payload
