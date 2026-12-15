import asyncio
from collections import defaultdict
from contextlib import asynccontextmanager


class ThreadBusy(Exception):
    pass


class ThreadLocks:
    def __init__(self) -> None:
        self._locks: dict[str, asyncio.Lock] = {}
        self._users: dict[str, int] = defaultdict(int)

    @asynccontextmanager
    async def hold(self, key: str, wait_seconds: float):
        lock = self._locks.setdefault(key, asyncio.Lock())
        self._users[key] += 1
        try:
            try:
                await asyncio.wait_for(lock.acquire(), timeout=wait_seconds)
            except TimeoutError:
                raise ThreadBusy(key) from None
            try:
                yield
            finally:
                lock.release()
        finally:
            self._users[key] -= 1
            if self._users[key] <= 0:
                self._users.pop(key, None)
                self._locks.pop(key, None)

    def active(self) -> int:
        return len(self._locks)


thread_locks = ThreadLocks()
