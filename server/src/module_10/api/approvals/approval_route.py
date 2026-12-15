from module_10.api.approvals import approval_controller
from module_10.api.approvals.approval_schema import PendingResponse
from module_10.api.chat.chat_schema import ChatResponse
from module_10.lib.api_key_guard import require_api_key
from module_10.lib.route import Route, RouteModule

approval_routes = RouteModule(
    prefix="/approvals",
    tags=["approvals"],
    middleware=[require_api_key],
    routes=[
        Route(
            method="GET",
            path="/{customer_id}/{thread_id}",
            controller=approval_controller.get_pending,
            response_model=PendingResponse,
            summary="Show the tool calls a thread is waiting to have approved",
        ),
        Route(
            method="POST",
            path="",
            controller=approval_controller.post_decision,
            response_model=ChatResponse,
            summary="Approve or reject the paused tool call and continue the run",
        ),
    ],
)
