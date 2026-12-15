"""Declarative route definitions that feature modules export.

Access is deny-by-default: every route must either carry a middleware tagged with
`access_guard` (on the route or its module) or be marked `public=True`.
`assert_routes_guarded` enforces this when the API router is built.
"""

from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel

HttpMethod = Literal["GET", "POST", "PUT", "PATCH", "DELETE"]
Controller = Callable[..., object]
Middleware = Callable[..., Awaitable[None] | None]
ResponseModel = type[BaseModel] | type[Sequence[BaseModel]]

_GUARD_MARK = "__access_guard__"


def access_guard[F: Callable[..., object]](func: F) -> F:
    """Decorator: mark middleware as enforcing access (auth, scopes, ...)."""
    setattr(func, _GUARD_MARK, True)
    return func


def is_access_guard(func: Callable[..., object]) -> bool:
    """True when `func` was marked with `access_guard`."""
    return bool(getattr(func, _GUARD_MARK, False))


@dataclass(frozen=True)
class Route:
    """One endpoint.

    The request is validated by the Pydantic types in the controller's signature,
    the response by `response_model`. `middleware` runs before the controller. `public` opts the
    route out of the access-guard requirement.
    """

    method: HttpMethod
    path: str
    controller: Controller
    response_model: ResponseModel | None = None
    status_code: int = 200
    middleware: Sequence[Middleware] = ()
    summary: str | None = None
    public: bool = False


@dataclass(frozen=True)
class RouteModule:
    """Every route of one feature, plus middleware shared by all of them."""

    prefix: str
    tags: Sequence[str]
    routes: Sequence[Route]
    middleware: Sequence[Middleware] = ()
    public: bool = False


def build_router(module: RouteModule) -> APIRouter:
    """Turn a `RouteModule` into a FastAPI `APIRouter`."""
    router = APIRouter(
        prefix=module.prefix,
        tags=list(module.tags),
        dependencies=[Depends(m) for m in module.middleware],
    )
    for route in module.routes:
        router.add_api_route(
            route.path,
            route.controller,
            methods=[route.method],
            response_model=route.response_model,
            status_code=route.status_code,
            dependencies=[Depends(m) for m in route.middleware],
            summary=route.summary,
        )
    return router


def is_guarded(module: RouteModule, route: Route) -> bool:
    """True when the route is public or some middleware on it or its module is an access guard."""
    if module.public or route.public:
        return True
    return any(is_access_guard(m) for m in (*module.middleware, *route.middleware))


def assert_routes_guarded(modules: Sequence[RouteModule]) -> None:
    """Refuse to build the API when any route has no access guard and is not marked public."""
    missing = [
        f"{route.method} {module.prefix}{route.path}"
        for module in modules
        for route in module.routes
        if not is_guarded(module, route)
    ]
    if missing:
        raise RuntimeError(f"Routes without an access guard: {', '.join(missing)}")
