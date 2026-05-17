from __future__ import annotations

import os
from typing import Any, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException

from deps.auth import require_api_user_payload

router = APIRouter()


def _supabase_base() -> str:
    return os.getenv("SUPABASE_URL", "").strip().rstrip("/")


def _service_role() -> str:
    return os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()


def _cleanup_tables() -> list[str]:
    raw = os.getenv(
        "SUPABASE_ACCOUNT_CLEANUP_TABLES",
        "feeds,feed_items,photos,analyses,captions,schedules,notifications,usage_logs",
    )
    return [name.strip() for name in raw.split(",") if name.strip()]


def _storage_buckets() -> list[str]:
    raw = os.getenv("SUPABASE_USER_STORAGE_BUCKETS", "photos,feeds,avatars")
    return [name.strip() for name in raw.split(",") if name.strip()]


def _service_headers(service_role: str) -> dict[str, str]:
    return {
        "apikey": service_role,
        "Authorization": f"Bearer {service_role}",
        "Content-Type": "application/json",
    }


async def _delete_table_rows(
    client: httpx.AsyncClient,
    base: str,
    headers: dict[str, str],
    table: str,
    user_id: str,
) -> None:
    await client.delete(
        f"{base}/rest/v1/{table}",
        params={"user_id": f"eq.{user_id}"},
        headers={**headers, "Prefer": "return=minimal"},
    )


async def _delete_profile_row(
    client: httpx.AsyncClient,
    base: str,
    headers: dict[str, str],
    user_id: str,
) -> None:
    await client.delete(
        f"{base}/rest/v1/profiles",
        params={"id": f"eq.{user_id}"},
        headers={**headers, "Prefer": "return=minimal"},
    )


async def _cleanup_storage_prefix(
    client: httpx.AsyncClient,
    base: str,
    headers: dict[str, str],
    bucket: str,
    user_id: str,
) -> None:
    list_res = await client.post(
        f"{base}/storage/v1/object/list/{bucket}",
        headers=headers,
        json={"prefix": f"{user_id}/", "limit": 1000, "offset": 0},
    )
    if list_res.status_code >= 400:
        return
    objects = list_res.json()
    if not isinstance(objects, list) or not objects:
        return
    paths = []
    for item in objects:
        if not isinstance(item, dict):
            continue
        name = item.get("name")
        if isinstance(name, str) and name:
            paths.append(f"{user_id}/{name}")
    if not paths:
        return
    for path in paths:
        await client.delete(
            f"{base}/storage/v1/object/{bucket}/{path}",
            headers=headers,
        )


@router.post("/api/account/delete")
async def delete_account(
    user: Optional[dict[str, Any]] = Depends(require_api_user_payload),
):
    if not user:
        raise HTTPException(status_code=401, detail="Connexion requise.")

    user_id = user.get("id")
    if not isinstance(user_id, str) or not user_id:
        raise HTTPException(status_code=401, detail="Session invalide.")

    base = _supabase_base()
    service_role = _service_role()
    if not base or not service_role:
        raise HTTPException(
            status_code=503,
            detail="Suppression compte indisponible (configuration serveur incomplète).",
        )

    headers = _service_headers(service_role)

    async with httpx.AsyncClient(timeout=20.0) as client:
        for table in _cleanup_tables():
            await _delete_table_rows(client, base, headers, table, user_id)
        await _delete_profile_row(client, base, headers, user_id)
        for bucket in _storage_buckets():
            await _cleanup_storage_prefix(client, base, headers, bucket, user_id)

        delete_res = await client.delete(
            f"{base}/auth/v1/admin/users/{user_id}",
            headers=headers,
        )
        if delete_res.status_code >= 400:
            raise HTTPException(
                status_code=502,
                detail="Impossible de supprimer le compte utilisateur côté Auth.",
            )

    return {"ok": True, "deleted_user_id": user_id}
