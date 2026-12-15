from fastapi import Request, Response

from module_10.api.auth import auth_service
from module_10.api.auth.auth_schema import LoginRequest, UserResponse


async def post_login(body: LoginRequest, request: Request, response: Response) -> UserResponse:
    return await auth_service.login(body, request, response)


async def post_refresh(request: Request, response: Response) -> UserResponse:
    return await auth_service.refresh(request, response)


async def post_logout(request: Request, response: Response) -> None:
    await auth_service.logout(request, response)


async def get_me(request: Request) -> UserResponse:
    return auth_service.me(request)
