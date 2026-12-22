from module_10.api.customer import customer_controller
from module_10.api.customer.customer_schema import Overview
from module_10.auth.guards import require_user
from module_10.lib.route import Route, RouteModule

customer_routes = RouteModule(
    prefix="/customer",
    tags=["customer"],
    routes=[
        Route(
            method="GET",
            path="/overview",
            controller=customer_controller.get_overview,
            response_model=Overview,
            summary="The logged-in customer's profile, orders, refunds and tickets",
            middleware=[require_user],
        ),
    ],
)
