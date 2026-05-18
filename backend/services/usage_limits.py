"""Limites d'usage pour /api/analyze et appels OpenAI (mémoire locale, par process)."""

from __future__ import annotations

import os
import time
from collections import defaultdict
from datetime import date
from threading import Lock

_lock = Lock()
_analyze_hits: dict[str, list[float]] = defaultdict(list)
_caption_hits: dict[str, list[float]] = defaultdict(list)
_preview_hits: dict[str, list[float]] = defaultdict(list)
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


def _rate_limit(
    bucket: dict[str, list[float]],
    ip: str,
    *,
    max_requests: int,
    window_sec: int,
    label: str,
) -> None:
    if max_requests <= 0:
        return

    now = time.time()
    with _lock:
        recent = [t for t in bucket[ip] if now - t < window_sec]
        if len(recent) >= max_requests:
            wait_min = max(1, int((window_sec - (now - recent[0]) + 59) // 60))
            raise RateLimitExceeded(
                f"Trop de requêtes {label}. Réessayez dans ~{wait_min} min (max {max_requests}/h)."
            )
        bucket[ip] = recent + [now]


def check_analyze_rate_limit(ip: str) -> None:
    """Par lot de 5 photos = 1 requête. 0 = illimité (recommandé en dev local)."""
    max_requests = _env_int("ANALYZE_MAX_REQUESTS_PER_HOUR", 0)
    window_sec = _env_int("ANALYZE_RATE_LIMIT_WINDOW_SEC", 3600)
    _rate_limit(
        _analyze_hits,
        ip,
        max_requests=max_requests,
        window_sec=window_sec,
        label="d'analyse",
    )


def check_captions_rate_limit(ip: str) -> None:
    """Quota séparé des lots d'analyse (légendes à la demande)."""
    max_requests = _env_int("CAPTIONS_MAX_REQUESTS_PER_HOUR", 0)
    window_sec = _env_int("CAPTIONS_RATE_LIMIT_WINDOW_SEC", 3600)
    _rate_limit(
        _caption_hits,
        ip,
        max_requests=max_requests,
        window_sec=window_sec,
        label="de légendes",
    )


def check_preview_rate_limit(ip: str) -> None:
    """Aperçus style/intensité. 0 = illimité, utile en dev local."""
    max_requests = _env_int("PREVIEW_MAX_REQUESTS_PER_HOUR", 0)
    window_sec = _env_int("PREVIEW_RATE_LIMIT_WINDOW_SEC", 3600)
    _rate_limit(
        _preview_hits,
        ip,
        max_requests=max_requests,
        window_sec=window_sec,
        label="d'aperçu",
    )


def try_acquire_openai_slot() -> bool:
    """Réserve un slot quotidien OpenAI. False = quota atteint, utiliser le mock."""
    # 0 = illimité. 50 photos ≈ 50 appels OpenAI : ne pas plafonner à 50 en dev.
    max_daily = _env_int("OPENAI_MAX_CALLS_PER_DAY", 0)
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
