from module_10.api.approvals import approval_controller
from module_10.api.approvals.approval_schema import PendingItem
from module_10.api.chat.chat_schema import ChatResponse
from module_10.auth.guards import require_session
from module_10.lib.route import Route, RouteModule

# Both routes need a login. Who may decide which call is checked inside, from `[approval]` in
# agent/config/tool_registry.config: refunds are for an admin, tickets for the customer who owns the chat.
approval_routes = RouteModule(
    prefix="/approvals",
    tags=["approvals"],
    routes=[
        Route(
            method="GET",
            path="",
            controller=approval_controller.get_pending,
            response_model=list[PendingItem],
            summary="Conversations waiting for approval: your own as a customer, those needing an admin as an admin",
            middleware=[require_session],
        ),
        Route(
            method="POST",
            path="",
            controller=approval_controller.post_decision,
            response_model=ChatResponse,
            summary="Approve or reject the paused tool call, if your role is the one that approves it",
            middleware=[require_session],
        ),
    ],
)
