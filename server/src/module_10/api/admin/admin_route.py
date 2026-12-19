from module_10.api.admin import admin_controller
from module_10.api.admin.admin_schema import AdminOverview
from module_10.auth.guards import require_admin
from module_10.lib.route import Route, RouteModule

admin_routes = RouteModule(
    prefix="/admin",
    tags=["admin"],
    routes=[
        Route(
            method="GET",
            path="/overview",
            controller=admin_controller.get_overview,
            response_model=AdminOverview,
            summary="Every customer's refunds, tickets and activity, for admins",
            middleware=[require_admin],
        ),
    ],
)
