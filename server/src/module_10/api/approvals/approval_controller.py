from fastapi import HTTPException, Request

from module_10.agent.inference import models
from module_10.api.approvals import approval_service
from module_10.api.approvals.approval_schema import DecisionRequest, PendingItem
from module_10.api.chat.chat_schema import ChatResponse


def _graph(request: Request):
    graph = getattr(request.app.state, "graph", None)
    if graph is None or not models.ready:
        raise HTTPException(status_code=503, detail="The agent is not ready")
    return graph


async def get_pending(request: Request) -> list[PendingItem]:
    # Whose approvals to show comes from the login (request.state.user), never from the URL.
    return await approval_service.list_pending(_graph(request), request.state.user)


async def post_decision(body: DecisionRequest, request: Request) -> ChatResponse:
    return await approval_service.decide(_graph(request), body, request.state.user)
