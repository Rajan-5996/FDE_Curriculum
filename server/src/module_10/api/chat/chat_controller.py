from fastapi import HTTPException, Request, Response
from fastapi.responses import StreamingResponse

from module_10.agent.inference import models
from module_10.api.chat import chat_service, chat_stream, chat_threads
from module_10.api.chat.chat_schema import ChatRequest, ChatResponse
from module_10.auth.guards import chat_owner


async def post_chat(body: ChatRequest, request: Request) -> ChatResponse:
    graph = getattr(request.app.state, "graph", None)
    if graph is None or not models.ready:
        raise HTTPException(status_code=503, detail="The agent is not ready")
    # The customer comes from the login (request.state.user), never from the request body.
    user = request.state.user
    return await chat_service.chat(graph, body, chat_owner(user), user.role)


async def post_chat_stream(body: ChatRequest, request: Request, response: Response) -> StreamingResponse:
    graph = _graph(request)
    stream = StreamingResponse(
        chat_stream.events(graph, body.message, body.thread_id, chat_owner(request.state.user), request.state.user.role),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )
    # A refreshed login cookie was set on `response` by the guard; a returned StreamingResponse would drop it.
    for cookie in response.headers.getlist("set-cookie"):
        stream.headers.append("set-cookie", cookie)
    return stream


def _graph(request: Request):
    graph = getattr(request.app.state, "graph", None)
    if graph is None or not models.ready:
        raise HTTPException(status_code=503, detail="The agent is not ready")
    return graph


async def get_threads(request: Request) -> list[chat_threads.ThreadSummary]:
    return await chat_threads.list_threads(_graph(request), chat_owner(request.state.user))


async def get_thread(thread_id: str, request: Request) -> chat_threads.ThreadDetail:
    detail = await chat_threads.get_thread(_graph(request), chat_owner(request.state.user), thread_id)
    if detail is None:
        raise HTTPException(status_code=404, detail="No such chat")
    return detail
