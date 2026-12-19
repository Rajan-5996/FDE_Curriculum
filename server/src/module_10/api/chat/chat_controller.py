from fastapi import HTTPException, Request

from module_10.agent.inference import models
from module_10.api.chat import chat_service, chat_threads
from module_10.api.chat.chat_schema import ChatRequest, ChatResponse


async def post_chat(body: ChatRequest, request: Request) -> ChatResponse:
    graph = getattr(request.app.state, "graph", None)
    if graph is None or not models.ready:
        raise HTTPException(status_code=503, detail="The agent is not ready")
    # The customer comes from the login (request.state.user), never from the request body.
    return await chat_service.chat(graph, body, request.state.user.customer_id)


def _graph(request: Request):
    graph = getattr(request.app.state, "graph", None)
    if graph is None or not models.ready:
        raise HTTPException(status_code=503, detail="The agent is not ready")
    return graph


async def get_threads(request: Request) -> list[chat_threads.ThreadSummary]:
    return await chat_threads.list_threads(_graph(request), request.state.user.customer_id)


async def get_thread(thread_id: str, request: Request) -> chat_threads.ThreadDetail:
    detail = await chat_threads.get_thread(_graph(request), request.state.user.customer_id, thread_id)
    if detail is None:
        raise HTTPException(status_code=404, detail="No such chat")
    return detail
