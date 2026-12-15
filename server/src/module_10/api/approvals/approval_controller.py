from typing import Annotated

from fastapi import HTTPException, Path, Request

from module_10.agent.inference import models
from module_10.api.approvals import approval_service
from module_10.api.approvals.approval_schema import DecisionRequest, PendingResponse
from module_10.api.chat.chat_schema import ID_PATTERN, ChatResponse

IdPath = Annotated[str, Path(min_length=1, max_length=64, pattern=ID_PATTERN)]


def _graph(request: Request):
    graph = getattr(request.app.state, "graph", None)
    if graph is None or not models.ready:
        raise HTTPException(status_code=503, detail="The agent is not ready")
    return graph


async def get_pending(customer_id: IdPath, thread_id: IdPath, request: Request) -> PendingResponse:
    return await approval_service.pending(_graph(request), customer_id, thread_id)


async def post_decision(body: DecisionRequest, request: Request) -> ChatResponse:
    return await approval_service.decide(_graph(request), body)
