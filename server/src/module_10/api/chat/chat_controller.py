from fastapi import HTTPException, Request

from module_10.agent.inference import models
from module_10.api.chat import chat_service
from module_10.api.chat.chat_schema import ChatRequest, ChatResponse


async def post_chat(body: ChatRequest, request: Request) -> ChatResponse:
    graph = getattr(request.app.state, "graph", None)
    if graph is None or not models.ready:
        raise HTTPException(status_code=503, detail="The agent is not ready")
    # The customer comes from the login (request.state.user), never from the request body.
    return await chat_service.chat(graph, body, request.state.user.customer_id)
