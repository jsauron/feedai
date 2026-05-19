from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache


def _truthy(value: str, *, default: bool = False) -> bool:
    if not value:
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def _csv(value: str, *, default: list[str]) -> list[str]:
    items = [item.strip() for item in value.split(",") if item.strip()]
    return items or default


def _int(value: str, *, default: int, minimum: int = 0) -> int:
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return default
    return max(minimum, parsed)


@dataclass(frozen=True)
class Settings:
    environment: str
    openai_api_key: str
    require_api_auth: bool
    supabase_url: str
    supabase_anon_key: str
    supabase_service_role_key: str
    supabase_graded_bucket: str
    analyze_return_base64: bool
    cors_origins: list[str]
    cors_allow_credentials: bool
    supabase_account_cleanup_tables: list[str]
    supabase_user_storage_buckets: list[str]
    retention_inactive_months: int
    retention_batch_size: int
    retention_dry_run: bool
    apple_client_id: str
    apple_team_id: str
    apple_key_id: str
    apple_private_key: str

    @property
    def openai_configured(self) -> bool:
        return bool(self.openai_api_key)

    @property
    def supabase_auth_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_anon_key)

    @property
    def supabase_admin_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_service_role_key)

    @property
    def apple_revoke_configured(self) -> bool:
        return bool(
            self.apple_client_id
            and self.apple_team_id
            and self.apple_key_id
            and self.apple_private_key
        )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    environment = os.getenv("ENVIRONMENT", "development").strip().lower()
    cors_origins_raw = os.getenv("CORS_ORIGINS", "").strip()
    if cors_origins_raw:
        cors_origins = _csv(cors_origins_raw, default=[])
    elif environment == "production":
        cors_origins = []
    else:
        cors_origins = ["*"]

    return Settings(
        environment=environment,
        openai_api_key=os.getenv("OPENAI_API_KEY", "").strip(),
        require_api_auth=_truthy(os.getenv("REQUIRE_API_AUTH", "true"), default=True),
        supabase_url=os.getenv("SUPABASE_URL", "").strip().rstrip("/"),
        supabase_anon_key=os.getenv("SUPABASE_ANON_KEY", "").strip(),
        supabase_service_role_key=os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip(),
        supabase_graded_bucket=os.getenv("SUPABASE_GRADED_BUCKET", "feeds").strip() or "feeds",
        analyze_return_base64=_truthy(
            os.getenv(
                "ANALYZE_RETURN_BASE64",
                "false" if environment == "production" else "true",
            )
        ),
        cors_origins=cors_origins,
        cors_allow_credentials=_truthy(os.getenv("CORS_ALLOW_CREDENTIALS", "false")),
        supabase_account_cleanup_tables=_csv(
            os.getenv(
                "SUPABASE_ACCOUNT_CLEANUP_TABLES",
                "feeds,feed_items,photos,analyses,captions,schedules,notifications,usage_logs",
            ),
            default=[],
        ),
        supabase_user_storage_buckets=_csv(
            os.getenv("SUPABASE_USER_STORAGE_BUCKETS", "photos,feeds,avatars"),
            default=["photos", "feeds", "avatars"],
        ),
        retention_inactive_months=_int(
            os.getenv("RETENTION_INACTIVE_MONTHS", "24"),
            default=24,
            minimum=1,
        ),
        retention_batch_size=_int(
            os.getenv("RETENTION_BATCH_SIZE", "50"),
            default=50,
            minimum=1,
        ),
        retention_dry_run=_truthy(os.getenv("RETENTION_DRY_RUN", "false")),
        apple_client_id=os.getenv("APPLE_CLIENT_ID", "").strip(),
        apple_team_id=os.getenv("APPLE_TEAM_ID", "").strip(),
        apple_key_id=os.getenv("APPLE_KEY_ID", "").strip(),
        apple_private_key=os.getenv("APPLE_PRIVATE_KEY", "").replace("\\n", "\n").strip(),
    )
