"""POST /chat/stream: the same turn as POST /chat, sent as Server-Sent Events while the agent works.

Events (each `event: <name>` with one JSON line of data):
- `meta`   {thread_id}                  first, so the UI can put the chat id in the address bar at once
- `status` {tool, label}                the agent started a tool ("Checking eligibility...")
- `delta`  {text}                       the next piece of the reply, as the model writes it
- `reset`  {}                           drop the text shown so far: it came before a tool call, it was not the reply
- `done`   ChatResponse                 last: the same body POST /chat returns (the reply in full)
- `error`  {status, detail}             instead of `done` when the turn failed (409 busy, 502, 504 ...)

Only the model's own words are streamed: tool calls, tool results and the conversation summary never reach the customer. The
thread lock and the chat timeout work as in POST /chat. A paused run (waiting for approval) just sends `done`.
"""

import asyncio
import logging
import uuid
from collections.abc import AsyncIterator
from typing import Any

from langgraph.errors import GraphRecursionError

from starlette.concurrency import run_in_threadpool

from module_10.agent.core.approvals import pending_requests
from module_10.api.approvals import refund_records
from module_10.api.chat import chat_repo
from module_10.api.chat.chat_service import loop_response, to_response
from module_10.config import CHAT_TIMEOUT_SECONDS, THREAD_LOCK_WAIT_SECONDS
from module_10.lib.sse import HEARTBEAT, frame, with_heartbeat
from module_10.lib.thread_lock import ThreadBusy, thread_locks

logger = logging.getLogger(__name__)

HEARTBEAT_SECONDS = 10


async def _pieces(graph: Any, message: str, customer_id: str, thread_key: str, role: str) -> AsyncIterator[str | tuple]:
    """The worker's events (see agent/core/token_relay.py), plus a heartbeat while the agent is quiet."""
    stream = chat_repo.stream_graph(graph, message, customer_id, thread_key, role)
    async for item in with_heartbeat(stream, HEARTBEAT_SECONDS):
        yield HEARTBEAT if item is None else item


async def events(
    graph: Any, message: str, thread_id: str | None, customer_id: str, role: str = "user"
) -> AsyncIterator[str]:
    thread_id = thread_id or uuid.uuid4().hex
    thread_key = f"{customer_id}:{thread_id}"
    try:
        async with thread_locks.hold(thread_key, THREAD_LOCK_WAIT_SECONDS):
            async with asyncio.timeout(CHAT_TIMEOUT_SECONDS):
                yield frame("meta", {"thread_id": thread_id})
                state = await chat_repo.thread_state(graph, thread_key)
                if waiting := pending_requests(state.interrupts):
                    # Paused on a person's decision: a new message must not start a new run.
                    await run_in_threadpool(refund_records.record_pending, customer_id, waiting)
                    yield frame("done", to_response(thread_id, state.values, waiting).model_dump(mode="json"))
                    return
                try:
                    async for piece in _pieces(graph, message, customer_id, thread_key, role):
                        yield piece if isinstance(piece, str) else frame(*piece)
                except GraphRecursionError:
                    logger.warning("agent hit the recursion limit for thread %s", thread_key)
                    yield frame("done", loop_response(thread_id).model_dump(mode="json"))
                    return
                # The finished (or paused) turn is read back from the saved state: it is the one source of truth.
                state = await chat_repo.thread_state(graph, thread_key)
                waiting = pending_requests(state.interrupts)
                if waiting:  # the agent now waits for an admin: write the refund row so every screen sees it
                    await run_in_threadpool(refund_records.record_pending, customer_id, waiting)
                yield frame("done", to_response(thread_id, state.values, waiting).model_dump(mode="json"))
    except ThreadBusy:
        yield frame("error", {"status": 409, "detail": "Another message in this thread is still being answered"})
    except TimeoutError:
        yield frame("error", {"status": 504, "detail": "The agent took too long to answer"})
    except Exception:
        logger.exception("agent stream failed")
        yield frame("error", {"status": 502, "detail": "The agent could not complete the request"})
