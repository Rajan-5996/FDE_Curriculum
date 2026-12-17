"""Redis cache for the read-only tools.

    value = cache.remember(cache.key("order_status", customer_id, order_id), ttl, lambda: db.order_status(...))
    cache.forget(cache.key(...), ...)          # after a write that makes those entries wrong

Rules this module keeps:
- It is only ever used from the tool layer (server.py), never inside db.py. `db.request_refund` calls
  `db.eligibility` itself, and that safety re-check must always read the live database.
- Keys include the customer id (hashed with the arguments), so one customer can never be served another's data.
- Every entry has a TTL, so a missed invalidation or a change made outside this server fixes itself.
- Redis is optional and never breaks a tool: with no REDIS_URL the cache is off, and on any Redis error the
  tool reads the database as before. After an error Redis is left alone for RETRY_AFTER seconds so a
  down Redis does not add a timeout to every call.
"""

import hashlib
import json
import logging
import time
from collections.abc import Callable
from typing import Any

import redis

from mcp_server.config import REDIS_URL

log = logging.getLogger(__name__)

PREFIX = "mcp:v1"
RETRY_AFTER = 10.0

_client: redis.Redis | None = None
_down_until = 0.0


def _redis() -> redis.Redis | None:
    global _client
    if not REDIS_URL or time.monotonic() < _down_until:
        return None
    if _client is None:
        _client = redis.Redis.from_url(
            REDIS_URL, socket_connect_timeout=0.25, socket_timeout=0.25, decode_responses=True
        )
    return _client


def _failed(exc: Exception) -> None:
    global _down_until
    _down_until = time.monotonic() + RETRY_AFTER
    log.warning("redis cache unavailable, reading the database for %.0fs: %s", RETRY_AFTER, exc)


def key(tool: str, customer_id: str, *args: str) -> str:
    """`mcp:v1:<tool>:<hash of customer id and arguments>`. Hashed, so odd input cannot make odd keys."""
    digest = hashlib.sha256(json.dumps([customer_id, *args]).encode()).hexdigest()[:32]
    return f"{PREFIX}:{tool}:{digest}"


def remember(cache_key: str, ttl_seconds: int, load: Callable[[], Any]) -> Any:
    """The cached value for `cache_key`, or `load()` (stored for `ttl_seconds`) when there is none."""
    r = _redis()
    if r is not None:
        try:
            if (hit := r.get(cache_key)) is not None:
                return json.loads(hit)
        except Exception as exc:
            _failed(exc)
            r = None
    value = load()
    if r is not None:
        try:
            r.set(cache_key, json.dumps(value), ex=ttl_seconds)
        except Exception as exc:
            _failed(exc)
    return value


def forget(*cache_keys: str) -> None:
    r = _redis()
    if r is None or not cache_keys:
        return
    try:
        r.delete(*cache_keys)
    except Exception as exc:
        _failed(exc)
