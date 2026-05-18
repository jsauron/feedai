from __future__ import annotations

import os
import sys
from urllib.request import Request, urlopen


REQUIRED_ENV = (
    "ENVIRONMENT",
    "REQUIRE_API_AUTH",
    "SUPABASE_URL",
    "SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "OPENAI_API_KEY",
    "ANALYZE_RETURN_BASE64",
    "SUPABASE_GRADED_BUCKET",
    "SCORING_LOCAL_ONLY",
)


def _truthy(value: str) -> bool:
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _check_env() -> list[str]:
    issues: list[str] = []
    for name in REQUIRED_ENV:
        if not os.getenv(name, "").strip():
            issues.append(f"missing env: {name}")

    if os.getenv("ENVIRONMENT", "").strip().lower() == "production":
        if not _truthy(os.getenv("REQUIRE_API_AUTH", "")):
            issues.append("REQUIRE_API_AUTH must be true in production")
        if _truthy(os.getenv("ANALYZE_RETURN_BASE64", "")):
            issues.append("ANALYZE_RETURN_BASE64 must be false in production")
        if not _truthy(os.getenv("SCORING_LOCAL_ONLY", "")):
            issues.append("SCORING_LOCAL_ONLY should be true for the current Render profile")

    return issues


def _check_supabase_storage() -> list[str]:
    if _truthy(os.getenv("FEEDAI_PREDEPLOY_SKIP_NETWORK", "")):
        return []

    url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    service_role = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    bucket = os.getenv("SUPABASE_GRADED_BUCKET", "feeds").strip() or "feeds"
    if not url or not service_role:
        return []

    req = Request(
        f"{url}/storage/v1/bucket/{bucket}",
        headers={
            "apikey": service_role,
            "Authorization": f"Bearer {service_role}",
        },
    )
    try:
        with urlopen(req, timeout=10) as res:
            if res.status != 200:
                return [f"storage bucket check failed: {bucket} returned {res.status}"]
    except Exception as exc:
        return [f"storage bucket check failed: {bucket} ({exc})"]
    return []


def main() -> int:
    issues = _check_env() + _check_supabase_storage()
    if issues:
        print("FeedAI predeploy check failed:")
        for issue in issues:
            print(f"- {issue}")
        return 1

    print("FeedAI predeploy check passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
