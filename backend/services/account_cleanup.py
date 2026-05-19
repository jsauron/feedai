from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx

from core.config import Settings, get_settings
from services.supabase import service_headers

logger = logging.getLogger("feedai.account_cleanup")


@dataclass(frozen=True)
class AccountDeletionResult:
    user_id: str
    auth_deleted: bool


@dataclass(frozen=True)
class InactivePurgeResult:
    cutoff_iso: str
    inactive_months: int
    dry_run: bool
    candidates: int
    deleted: int
    failed: list[dict[str, str]]


def retention_cutoff(inactive_months: int, *, now: datetime | None = None) -> datetime:
    baseline = now or datetime.now(timezone.utc)
    return baseline - timedelta(days=max(1, inactive_months) * 30)


def _cleanup_tables(settings: Settings) -> list[str]:
    return settings.supabase_account_cleanup_tables


def _storage_buckets(settings: Settings) -> list[str]:
    return settings.supabase_user_storage_buckets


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
    await _delete_storage_prefix(client, base, headers, bucket, f"{user_id}/")
    await _delete_storage_prefix(client, base, headers, bucket, f"users/{user_id}/")


async def _delete_storage_prefix(
    client: httpx.AsyncClient,
    base: str,
    headers: dict[str, str],
    bucket: str,
    prefix: str,
) -> None:
    list_res = await client.post(
        f"{base}/storage/v1/object/list/{bucket}",
        headers=headers,
        json={"prefix": prefix, "limit": 1000, "offset": 0},
    )
    if list_res.status_code >= 400:
        logger.warning(
            "storage cleanup list failed bucket=%s prefix=%s status=%s",
            bucket,
            prefix,
            list_res.status_code,
        )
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
            path = f"{prefix}{name}"
            if item.get("id") is None:
                await _delete_storage_prefix(client, base, headers, bucket, f"{path}/")
            else:
                paths.append(path)

    for path in paths:
        await client.delete(
            f"{base}/storage/v1/object/{bucket}/{path}",
            headers=headers,
        )


async def delete_user_account(
    client: httpx.AsyncClient,
    user_id: str,
    *,
    settings: Settings | None = None,
) -> AccountDeletionResult:
    settings = settings or get_settings()
    base = settings.supabase_url
    headers = service_headers(settings)

    for table in _cleanup_tables(settings):
        await _delete_table_rows(client, base, headers, table, user_id)
    await _delete_profile_row(client, base, headers, user_id)
    for bucket in _storage_buckets(settings):
        await _cleanup_storage_prefix(client, base, headers, bucket, user_id)

    delete_res = await client.delete(
        f"{base}/auth/v1/admin/users/{user_id}",
        headers=headers,
    )
    if delete_res.status_code >= 400:
        raise RuntimeError(f"Supabase Auth delete failed status={delete_res.status_code}")

    return AccountDeletionResult(user_id=user_id, auth_deleted=True)


async def fetch_inactive_profile_ids(
    client: httpx.AsyncClient,
    *,
    settings: Settings | None = None,
    cutoff: datetime,
    limit: int,
) -> list[str]:
    settings = settings or get_settings()
    cutoff_iso = cutoff.isoformat()
    res = await client.get(
        f"{settings.supabase_url}/rest/v1/profiles",
        params={
            "select": "id,last_seen_at,created_at",
            "or": f"(last_seen_at.lt.{cutoff_iso},and(last_seen_at.is.null,created_at.lt.{cutoff_iso}))",
            "order": "created_at.asc",
            "limit": str(max(1, limit)),
        },
        headers=service_headers(settings),
    )
    if res.status_code >= 400:
        raise RuntimeError(f"Inactive profile query failed status={res.status_code}: {res.text[:240]}")

    rows = res.json()
    if not isinstance(rows, list):
        return []

    ids: list[str] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        user_id = row.get("id")
        if isinstance(user_id, str) and user_id:
            ids.append(user_id)
    return ids


async def purge_inactive_accounts(
    *,
    settings: Settings | None = None,
    dry_run: bool | None = None,
) -> InactivePurgeResult:
    settings = settings or get_settings()
    if not settings.supabase_admin_configured:
        raise RuntimeError("Supabase admin config is missing")

    effective_dry_run = settings.retention_dry_run if dry_run is None else dry_run
    cutoff = retention_cutoff(settings.retention_inactive_months)
    cutoff_iso = cutoff.isoformat()
    failed: list[dict[str, str]] = []

    async with httpx.AsyncClient(timeout=30.0) as client:
        candidates = await fetch_inactive_profile_ids(
            client,
            settings=settings,
            cutoff=cutoff,
            limit=settings.retention_batch_size,
        )

        deleted = 0
        if not effective_dry_run:
            for user_id in candidates:
                try:
                    await delete_user_account(client, user_id, settings=settings)
                    deleted += 1
                except Exception as exc:  # pragma: no cover - network/provider failure
                    logger.exception("inactive account purge failed user_id=%s", user_id)
                    failed.append({"user_id": user_id, "error": str(exc)})

    return InactivePurgeResult(
        cutoff_iso=cutoff_iso,
        inactive_months=settings.retention_inactive_months,
        dry_run=effective_dry_run,
        candidates=len(candidates),
        deleted=deleted,
        failed=failed,
    )
