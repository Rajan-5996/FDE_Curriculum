"""Small helpers for Server-Sent Events."""

import asyncio
import json
from collections.abc import AsyncIterator
from typing import Any

HEARTBEAT = ": ping\n\n" 

def frame(event: str, data: Any) -> str:
    """One SSE message. `data` is sent as a single line of JSON."""
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


async def with_heartbeat[T](source: AsyncIterator[T], seconds: float) -> AsyncIterator[T | None]:
    """Yield what `source` yields; yield None whenever it has been quiet for `seconds`."""
    it = source.__aiter__()
    pending = asyncio.ensure_future(it.__anext__())
    try:
        while True:
            done, _ = await asyncio.wait({pending}, timeout=seconds)
            if not done:
                yield None
                continue
            try:
                item = pending.result()
            except StopAsyncIteration:
                return
            yield item
            pending = asyncio.ensure_future(it.__anext__())
    finally:
        if not pending.done():
            pending.cancel()
        await asyncio.gather(pending, return_exceptions=True)
        close = getattr(it, "aclose", None)
        if close:
            await close()
