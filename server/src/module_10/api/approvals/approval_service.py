from typing import Any

from fastapi import HTTPException

from module_10.agent.core.approvals import pending_requests, resume_command
from module_10.api.approvals.approval_schema import DecisionRequest, PendingResponse
from module_10.api.chat import chat_repo, chat_service
from module_10.api.chat.chat_schema import ChatResponse, PendingAction


async def pending(graph: Any, customer_id: str, thread_id: str) -> PendingResponse:
    state = await chat_repo.thread_state(graph, f"{customer_id}:{thread_id}")
    waiting = pending_requests(state.interrupts)
    return PendingResponse(thread_id=thread_id, pending=[PendingAction(**p) for p in waiting])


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
