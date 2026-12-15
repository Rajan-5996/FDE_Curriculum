from module_10.api.chat import chat_controller
from module_10.api.chat.chat_schema import ChatResponse
from module_10.lib.api_key_guard import require_api_key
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
            middleware=[require_api_key],
        ),
    ],
)
