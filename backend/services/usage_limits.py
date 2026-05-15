"""Limites d'usage pour /api/analyze et appels OpenAI (mémoire locale, par process)."""

from __future__ import annotations

import os
import time
from collections import defaultdict
from datetime import date
from threading import Lock

_lock = Lock()
_ip_hits: dict[str, list[float]] = defaultdict(list)
_openai_day: str = ""
_openai_count: int = 0


class RateLimitExceeded(Exception):
    pass


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        return int(raw)
    except ValueError:
        return default


def client_ip(request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    if request.client:
        return request.client.host
    return "unknown"


def check_analyze_rate_limit(ip: str) -> None:
    max_requests = _env_int("ANALYZE_MAX_REQUESTS_PER_HOUR", 20)
    window_sec = _env_int("ANALYZE_RATE_LIMIT_WINDOW_SEC", 3600)
    if max_requests <= 0:
        return

    now = time.time()
    with _lock:
        recent = [t for t in _ip_hits[ip] if now - t < window_sec]
        if len(recent) >= max_requests:
            raise RateLimitExceeded(
                f"Trop de requêtes d'analyse. Réessayez dans quelques minutes (max {max_requests}/h)."
            )
        _ip_hits[ip] = recent + [now]


def try_acquire_openai_slot() -> bool:
    """Réserve un slot quotidien OpenAI. False = quota atteint, utiliser le mock."""
    max_daily = _env_int("OPENAI_MAX_CALLS_PER_DAY", 50)
    if max_daily <= 0:
        return True

    today = date.today().isoformat()
    with _lock:
        global _openai_day, _openai_count
        if _openai_day != today:
            _openai_day = today
            _openai_count = 0
        if _openai_count >= max_daily:
            return False
        _openai_count += 1
        return True
