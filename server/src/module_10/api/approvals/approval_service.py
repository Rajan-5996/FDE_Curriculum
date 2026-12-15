from typing import Any

from fastapi import HTTPException
from sqlalchemy import text
from starlette.concurrency import run_in_threadpool

from module_10.agent.core.approvals import pending_requests, resume_command
from module_10.api.approvals.approval_schema import DecisionRequest, PendingItem
from module_10.api.chat import chat_repo, chat_service
from module_10.api.chat.chat_schema import ChatResponse, PendingAction
from module_10.auth.tokens import CurrentUser
from module_10.db.session import SessionLocal

MAX_THREADS = 200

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
    ORDER BY w.thread_id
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
    """What is waiting for approval.

    A customer (`user`) sees only their own threads: the customer id comes from the login cookie, not from
    the request. An `admin` has no customer, so sees every customer's. The database narrows the search; the
    graph's own saved state decides what is really still paused.
    """
    items: list[PendingItem] = []
    for thread_key in await run_in_threadpool(_candidate_threads, user.customer_id):
        state = await chat_repo.thread_state(graph, thread_key)
        waiting = pending_requests(state.interrupts)
        if not waiting:
            continue
        customer_id, _, thread_id = thread_key.partition(":")
        items.append(
            PendingItem(
                customer_id=customer_id,
                thread_id=thread_id,
                waiting_since=state.created_at,
                pending=[PendingAction(**p) for p in waiting],
            )
        )
    return items


async def decide(graph: Any, body: DecisionRequest) -> ChatResponse:
    """Approve or reject the tool call a thread is paused on, then return what the agent says next."""
    thread_key = f"{body.customer_id}:{body.thread_id}"

    async def resume() -> dict:
        state = await chat_repo.thread_state(graph, thread_key)
        waiting = pending_requests(state.interrupts)
        if not waiting:
            raise HTTPException(status_code=409, detail="Nothing is waiting for approval in this thread")
        command = resume_command(body.decision, len(waiting), body.message)
        return await chat_repo.resume_graph(graph, command, body.customer_id, thread_key)

    result = await chat_service.guarded(thread_key, resume)
    return chat_service.to_response(body.thread_id, result)
