import pytest

from services import usage_limits


def test_preview_rate_limit_uses_dedicated_bucket(monkeypatch):
    monkeypatch.setenv("PREVIEW_MAX_REQUESTS_PER_HOUR", "1")
    monkeypatch.setenv("PREVIEW_RATE_LIMIT_WINDOW_SEC", "3600")

    usage_limits.check_preview_rate_limit("preview-user")

    with pytest.raises(usage_limits.RateLimitExceeded):
        usage_limits.check_preview_rate_limit("preview-user")


def test_preview_rate_limit_does_not_consume_analyze_bucket(monkeypatch):
    monkeypatch.setenv("PREVIEW_MAX_REQUESTS_PER_HOUR", "1")
    monkeypatch.setenv("ANALYZE_MAX_REQUESTS_PER_HOUR", "1")
    monkeypatch.setenv("PREVIEW_RATE_LIMIT_WINDOW_SEC", "3600")
    monkeypatch.setenv("ANALYZE_RATE_LIMIT_WINDOW_SEC", "3600")

    usage_limits.check_preview_rate_limit("shared-user")
    usage_limits.check_analyze_rate_limit("shared-user")
