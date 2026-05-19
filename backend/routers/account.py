from __future__ import annotations

from typing import Any, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from core.config import get_settings
from deps.auth import require_api_user_payload
from services.account_cleanup import delete_user_account
from services.apple_auth import revoke_apple_authorization_code

router = APIRouter()


class AccountDeleteRequest(BaseModel):
    apple_authorization_code: str | None = Field(default=None, max_length=4096)


def _supabase_base() -> str:
    return get_settings().supabase_url


def _service_role() -> str:
    return get_settings().supabase_service_role_key


@router.post("/api/account/delete")
async def delete_account(
    body: AccountDeleteRequest,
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

    async with httpx.AsyncClient(timeout=20.0) as client:
        if body.apple_authorization_code:
            try:
                await revoke_apple_authorization_code(client, body.apple_authorization_code)
            except RuntimeError:
                raise HTTPException(
                    status_code=502,
                    detail="Révocation Apple indisponible. Réessaie dans un instant.",
                ) from None

        try:
            await delete_user_account(client, user_id)
        except RuntimeError:
            raise HTTPException(
                status_code=502,
                detail="Impossible de supprimer le compte utilisateur côté Auth.",
            ) from None

    return {"ok": True, "deleted_user_id": user_id}
