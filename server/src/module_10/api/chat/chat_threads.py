"""A customer's saved chat sessions, read from the graph's checkpoints (thread id is "<customer_id>:<thread_id>")."""

import asyncio
from datetime import datetime
from typing import Any

from langchain_core.messages import AIMessage, HumanMessage
from pydantic import BaseModel
from sqlalchemy import text
from starlette.concurrency import run_in_threadpool

from module_10.agent.core.approvals import pending_requests
from module_10.agent.core.output import ImageRef
from module_10.api.chat import chat_repo
from module_10.api.chat.chat_schema import PendingAction
from module_10.db.session import SessionLocal

MAX_THREADS = 30

LATEST = """
    SELECT split_part(thread_id, ':', 2) AS tid
    FROM graph.checkpoints
    WHERE checkpoint_ns = '' AND split_part(thread_id, ':', 1) = :cid
    GROUP BY thread_id
    ORDER BY max(checkpoint_id) DESC
    LIMIT :limit
"""


class ThreadSummary(BaseModel):
    thread_id: str
    title: str
    updated_at: datetime | None = None
    waiting: bool = False


class ThreadMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str
    images: list[ImageRef] = []  # pictures shown with an assistant reply


class ThreadDetail(BaseModel):
    thread_id: str
    title: str
    messages: list[ThreadMessage]
    waiting: bool = False
    pending: list[PendingAction] = []


def _text(message: Any) -> str:
    return message.content if isinstance(message.content, str) else ""


def _messages(values: dict) -> list[ThreadMessage]:
    out: list[ThreadMessage] = []
    for m in values.get("messages", []):
        if isinstance(m, HumanMessage) and _text(m):
            out.append(ThreadMessage(role="user", content=_text(m)))
        elif isinstance(m, AIMessage) and _text(m) and not m.tool_calls:
            out.append(ThreadMessage(role="assistant", content=_text(m), images=m.additional_kwargs.get("images", [])))
    return out


def _title(messages: list[ThreadMessage]) -> str:
    first = next((m.content for m in messages if m.role == "user"), "New chat")
    return first if len(first) <= 48 else first[:47].rstrip() + "…"


def _tids(customer_id: str) -> list[str]:
    with SessionLocal() as db:
        return [r[0] for r in db.execute(text(LATEST), {"cid": customer_id, "limit": MAX_THREADS})]


async def list_threads(graph: Any, customer_id: str) -> list[ThreadSummary]:
    tids = await run_in_threadpool(_tids, customer_id)
    states = await asyncio.gather(*(chat_repo.thread_state(graph, f"{customer_id}:{t}") for t in tids))
    out = []
    for tid, state in zip(tids, states):
        messages = _messages(state.values or {})
        if not messages:
            continue
        out.append(
            ThreadSummary(
                thread_id=tid,
                title=_title(messages),
                updated_at=state.created_at,
                waiting=bool(pending_requests(state.interrupts)),
            )
        )
    return out


async def get_thread(graph: Any, customer_id: str, thread_id: str) -> ThreadDetail | None:
    state = await chat_repo.thread_state(graph, f"{customer_id}:{thread_id}")
    messages = _messages(state.values or {})
    if not messages:
        return None
    pending = pending_requests(state.interrupts)
    return ThreadDetail(
        thread_id=thread_id,
        title=_title(messages),
        messages=messages,
        waiting=bool(pending),
        pending=[PendingAction(**p) for p in pending],
    )
