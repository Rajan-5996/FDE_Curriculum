"""A small in-memory limit on failed logins, per username and per client address.

It lives in the server process: a restart clears it, and with several workers each keeps its own count.
"""

import time
from collections import defaultdict, deque

MAX_FAILURES = 5
WINDOW_SECONDS = 15 * 60

_failures: dict[str, deque[float]] = defaultdict(deque)


def _recent(key: str) -> deque[float]:
    failures = _failures[key]
    cutoff = time.monotonic() - WINDOW_SECONDS
    while failures and failures[0] < cutoff:
        failures.popleft()
    return failures


def blocked(*keys: str) -> bool:
    return any(len(_recent(k)) >= MAX_FAILURES for k in keys)


def record_failure(*keys: str) -> None:
    for k in keys:
        _recent(k).append(time.monotonic())


def clear(*keys: str) -> None:
    for k in keys:
        _failures.pop(k, None)
