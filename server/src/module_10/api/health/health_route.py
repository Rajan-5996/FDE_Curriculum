"""Routes of the health feature."""

from module_10.api.health import health_controller
from module_10.api.health.health_schema import HealthResponse
from module_10.lib.route import Route, RouteModule

health_routes = RouteModule(
    prefix="/health",
    tags=["health"],
    routes=[
        Route(
            method="GET",
            path="",
            controller=health_controller.get_health,
            response_model=HealthResponse,
            summary="Service and gateway health",
            public=True,
        ),
    ],
)
