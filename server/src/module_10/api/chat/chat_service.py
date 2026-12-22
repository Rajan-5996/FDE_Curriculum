import asyncio
import logging
import uuid
from collections.abc import Awaitable, Callable
from typing import Any

from fastapi import HTTPException
from langgraph.errors import GraphRecursionError

from starlette.concurrency import run_in_threadpool

from module_10.agent.core.approvals import pending_requests
from module_10.api.approvals import refund_records
from module_10.api.chat import chat_repo
from module_10.api.chat.chat_schema import ChatRequest, ChatResponse, PendingAction
from module_10.config import CHAT_TIMEOUT_SECONDS, THREAD_LOCK_WAIT_SECONDS
from module_10.lib.thread_lock import ThreadBusy, thread_locks

logger = logging.getLogger(__name__)

WAITING_REPLY = (
    "Your request is waiting for approval by a person. I will not do anything until it is decided; "
    "message me again afterwards."
)
LOOP_REPLY = (
    "Sorry, I couldn't finish that one. Could you tell me the order ID and what you'd like to do "
    "(refund, track, or talk to a person)?"
)
CONFIRM_REPLY = "I am ready to raise this for you. Please confirm to go ahead, or cancel."


async def guarded(thread_key: str, call: Callable[[], Awaitable[Any]]) -> Any:
    """Run `call` holding the thread's lock, with the chat timeout and the API's error mapping."""
    try:
        async with thread_locks.hold(thread_key, THREAD_LOCK_WAIT_SECONDS):
            return await asyncio.wait_for(call(), timeout=CHAT_TIMEOUT_SECONDS)
    except ThreadBusy:
        raise HTTPException(
            status_code=409, detail="Another message in this thread is still being answered"
        )
    except TimeoutError:
        raise HTTPException(status_code=504, detail="The agent took too long to answer")
    except HTTPException:
        raise
    except Exception:
        logger.exception("agent run failed")
        raise HTTPException(status_code=502, detail="The agent could not complete the request")


def to_response(thread_id: str, result: dict, pending: list[dict] | None = None) -> ChatResponse:
    """Build the API answer from a graph result, or from a paused run when `pending` is given."""
    common = dict(
        thread_id=thread_id,
        intent=result.get("intent", ""),
        intent_confidence=result.get("intent_confidence", 0.0),
        skill=result.get("skill", ""),
        tools=result.get("tools", []),
        usage=result.get("usage") or {},
    )
    if pending is None:
        pending = pending_requests(result.get("__interrupt__"))
    if pending:
        args = pending[0]["args"]
        return ChatResponse(
            **common,
            reply=CONFIRM_REPLY if all(p["approver"] == "user" for p in pending) else WAITING_REPLY,
            status="pending_approval",
            order_id=args.get("order_id"),
            pending_approval=[PendingAction(**p) for p in pending],
        )
    output = result["output"]
    return ChatResponse(
        **common,
        reply=result["reply"],
        status=output["status"],
        order_id=output.get("order_id"),
        ticket_id=output.get("ticket_id"),
        amount_inr=output.get("amount_inr"),
        images=output.get("images", []),
    )


def loop_response(thread_id: str) -> ChatResponse:
    return ChatResponse(
        thread_id=thread_id,
        reply=LOOP_REPLY,
        intent="",
        intent_confidence=0.0,
        skill="",
        tools=[],
        status="needs_human",
        usage={},
    )


async def chat(graph: Any, body: ChatRequest, customer_id: str, role: str = "user") -> ChatResponse:
    thread_id = body.thread_id or uuid.uuid4().hex
    thread_key = f"{customer_id}:{thread_id}"

    async def run() -> dict | ChatResponse:
        state = await chat_repo.thread_state(graph, thread_key)
        if waiting := pending_requests(state.interrupts):
            # The thread is paused on a person's decision: a new message must not start a new run.
            await run_in_threadpool(refund_records.record_pending, customer_id, waiting)
            return to_response(thread_id, state.values, waiting)
        try:
            result = await chat_repo.run_graph(graph, body.message, customer_id, thread_key, role)
            if paused := pending_requests(result.get("__interrupt__")):
                # The agent now waits for an admin: write the refund row so every screen can see the request.
                await run_in_threadpool(refund_records.record_pending, customer_id, paused)
            return result
        except GraphRecursionError:
            # The model kept calling tools without finishing: answer politely instead of a 502.
            logger.warning("agent hit the recursion limit for thread %s", thread_key)
            return loop_response(thread_id)

    result = await guarded(thread_key, run)
    return result if isinstance(result, ChatResponse) else to_response(thread_id, result)
