from typing import Any

from fastapi import HTTPException
from sqlalchemy import text
from starlette.concurrency import run_in_threadpool

from module_10.agent.core.approvals import pending_requests, resume_command
from module_10.api.approvals import refund_records
from module_10.api.approvals.approval_schema import DecisionRequest, PendingItem
from module_10.api.chat import chat_repo, chat_service
from module_10.api.chat.chat_schema import ChatResponse, PendingAction
from module_10.auth.tokens import CurrentUser
from module_10.db.session import SessionLocal

MAX_THREADS = 500

# Threads whose latest saved step is a pause for approval. A thread is stored as "<customer_id>:<thread_id>".
CANDIDATES = """
    SELECT w.thread_id
    FROM graph.checkpoint_writes w
    JOIN (SELECT thread_id, max(checkpoint_id) AS latest
          FROM graph.checkpoints WHERE checkpoint_ns = '' GROUP BY thread_id) l
      ON l.thread_id = w.thread_id AND l.latest = w.checkpoint_id
    WHERE w.channel = '__interrupt__' AND w.checkpoint_ns = ''
      {only_customer}
    GROUP BY w.thread_id
    ORDER BY max(w.checkpoint_id) DESC
    LIMIT :limit
"""


def _candidate_threads(customer_id: str | None) -> list[str]:
    only = "AND split_part(w.thread_id, ':', 1) = :cid" if customer_id else ""
    params: dict[str, Any] = {"limit": MAX_THREADS}
    if customer_id:
        params["cid"] = customer_id
    with SessionLocal() as db:
        return [r[0] for r in db.execute(text(CANDIDATES.format(only_customer=only)), params)]


async def list_pending(graph: Any, user: CurrentUser) -> list[PendingItem]:
    """What is waiting for approval, as seen by the caller.

    The customer id comes from the login cookie, never from the request.
    - A `user` sees their own conversations that are paused, whoever has to decide them. `can_decide`
      says whether it is their turn (a ticket) or an admin's (a refund).
    - An `admin` sees every customer's paused conversations that need an admin, and nothing that only the
      customer can approve.
    The database narrows the search; the graph's own saved state decides what is really still paused.
    """
    items: list[PendingItem] = []
    for thread_key in await run_in_threadpool(_candidate_threads, user.customer_id):
        state = await chat_repo.thread_state(graph, thread_key)
        waiting = pending_requests(state.interrupts)
        if not waiting:
            continue
        if user.role == "admin" and not any(p["approver"] == "admin" for p in waiting):
            continue
        customer_id, _, thread_id = thread_key.partition(":")
        items.append(
            PendingItem(
                customer_id=customer_id,
                thread_id=thread_id,
                waiting_since=state.created_at,
                can_decide=all(p["approver"] == user.role for p in waiting),
                pending=[PendingAction(**p) for p in waiting],
            )
        )
    return items


def _whose_thread(body: DecisionRequest, user: CurrentUser) -> str:
    """A customer can only act on their own conversations; an admin names the customer."""
    if user.role == "admin":
        if not body.customer_id:
            raise HTTPException(status_code=422, detail="customer_id is required for an admin")
        return body.customer_id
    if body.customer_id and body.customer_id != user.customer_id:
        raise HTTPException(status_code=403, detail="That conversation is not yours")
    return user.customer_id or ""


async def decide(graph: Any, body: DecisionRequest, user: CurrentUser) -> ChatResponse:
    """Approve or reject the tool call a thread is paused on, then return what the agent says next.

    Only the role set for the tool in `[approval]` of tool_registry.config may decide it.
    """
    customer_id = _whose_thread(body, user)
    thread_key = f"{customer_id}:{body.thread_id}"

    async def resume() -> dict:
        state = await chat_repo.thread_state(graph, thread_key)
        waiting = pending_requests(state.interrupts)
        if not waiting:
            raise HTTPException(status_code=409, detail="Nothing is waiting for approval in this thread")
        needed = sorted({p["approver"] for p in waiting})
        if needed != [user.role]:
            raise HTTPException(
                status_code=403, detail=f"This needs approval from: {', '.join(needed)}"
            )
        command = resume_command(body.decision, len(waiting), body.message)
        result = await chat_repo.resume_graph(graph, command, customer_id, thread_key)
        # Record who decided on the refund row (and close it if the tool could not carry the approval out).
        await run_in_threadpool(refund_records.settle, customer_id, waiting, body.decision, user.username)
        return result

    result = await chat_service.guarded(thread_key, resume)
    return chat_service.to_response(body.thread_id, result)
