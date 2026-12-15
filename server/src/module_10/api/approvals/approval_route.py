from module_10.api.approvals import approval_controller
from module_10.api.approvals.approval_schema import PendingItem
from module_10.api.chat.chat_schema import ChatResponse
from module_10.auth.guards import require_admin, require_session
from module_10.lib.route import Route, RouteModule

approval_routes = RouteModule(
    prefix="/approvals",
    tags=["approvals"],
    routes=[
        Route(
            method="GET",
            path="",
            controller=approval_controller.get_pending,
            response_model=list[PendingItem],
            summary="Conversations waiting for approval: your own as a customer, everyone's as an admin",
            middleware=[require_session],
        ),
        Route(
            method="POST",
            path="",
            controller=approval_controller.post_decision,
            response_model=ChatResponse,
            summary="Approve or reject the paused tool call and continue the run (admin only)",
            middleware=[require_admin],
        ),
    ],
)
