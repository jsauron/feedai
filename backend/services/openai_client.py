from __future__ import annotations

from openai import AsyncOpenAI

from core.config import get_settings

OPENAI_TIMEOUT_SEC = 45.0
OPENAI_MAX_RETRIES = 1


def create_openai_client(*, api_key: str | None = None, timeout: float = OPENAI_TIMEOUT_SEC) -> AsyncOpenAI:
    key = (api_key or get_settings().openai_api_key).strip()
    return AsyncOpenAI(api_key=key, timeout=timeout, max_retries=OPENAI_MAX_RETRIES)
