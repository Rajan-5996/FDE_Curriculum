from module_10.api.chat import chat_controller, chat_threads
from module_10.api.chat.chat_schema import ChatResponse
from module_10.auth.guards import require_chat
from module_10.lib.route import Route, RouteModule

chat_routes = RouteModule(
    prefix="/chat",
    tags=["chat"],
    routes=[
        Route(
            method="POST",
            path="",
            controller=chat_controller.post_chat,
            response_model=ChatResponse,
            summary="Send a customer message to the agent",
            middleware=[require_chat],
        ),
        Route(
            method="POST",
            path="/stream",
            controller=chat_controller.post_chat_stream,
            summary="Send a customer message and stream the agent's reply as Server-Sent Events",
            middleware=[require_chat],
        ),
        Route(
            method="GET",
            path="/threads",
            controller=chat_controller.get_threads,
            response_model=list[chat_threads.ThreadSummary],
            summary="The logged-in customer's chat sessions, newest first",
            middleware=[require_chat],
        ),
        Route(
            method="GET",
            path="/threads/{thread_id}",
            controller=chat_controller.get_thread,
            response_model=chat_threads.ThreadDetail,
            summary="One of the customer's chat sessions with its messages",
            middleware=[require_chat],
        ),
    ],
)
