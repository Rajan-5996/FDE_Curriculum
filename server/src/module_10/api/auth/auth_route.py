from module_10.api.auth import auth_controller
from module_10.api.auth.auth_schema import UserResponse
from module_10.auth.guards import require_session
from module_10.lib.route import Route, RouteModule

auth_routes = RouteModule(
    prefix="/auth",
    tags=["auth"],
    routes=[
        Route(
            method="POST",
            path="/login",
            controller=auth_controller.post_login,
            response_model=UserResponse,
            summary="Log in; sets the encrypted _ras cookie",
            public=True,
        ),
        Route(
            method="POST",
            path="/refresh",
            controller=auth_controller.post_refresh,
            response_model=UserResponse,
            summary="Swap the refresh token in _ras for a new access + refresh token (sets a new cookie)",
            public=True,
        ),
        Route(
            method="POST",
            path="/logout",
            controller=auth_controller.post_logout,
            status_code=204,
            summary="Log out and clear the _ras cookie",
            middleware=[require_session],
        ),
        Route(
            method="GET",
            path="/me",
            controller=auth_controller.get_me,
            response_model=UserResponse,
            summary="Who is logged in",
            middleware=[require_session],
        ),
    ],
)
