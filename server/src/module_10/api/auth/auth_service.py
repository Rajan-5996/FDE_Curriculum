from fastapi import HTTPException, Request, Response
from starlette.concurrency import run_in_threadpool

from module_10.api.auth.auth_schema import LoginRequest, UserResponse
from module_10.auth import service, throttle
from module_10.auth.crypto import unseal
from module_10.auth.guards import clear_session_cookie, set_session_cookie
from module_10.config import AUTH_COOKIE_NAME, AUTH_REFRESH_DAYS
from module_10.db.session import SessionLocal
from datetime import UTC, datetime, timedelta


def _login(username: str, password: str):
    with SessionLocal() as db:
        return service.login(db, username, password)


def _rotate(rt: str):
    with SessionLocal() as db:
        return service.rotate(db, rt)


def _logout(rt: str) -> None:
    with SessionLocal() as db:
        service.logout(db, rt)


async def login(body: LoginRequest, request: Request, response: Response) -> UserResponse:
    client = request.client.host if request.client else "unknown"
    keys = (f"user:{body.username.lower()}", f"ip:{client}")
    if throttle.blocked(*keys):
        raise HTTPException(status_code=429, detail="Too many failed logins. Try again later.")
    result = await run_in_threadpool(_login, body.username, body.password)
    if result is None:
        throttle.record_failure(*keys)
        raise HTTPException(status_code=401, detail="Wrong username or password")
    throttle.clear(keys[0])
    user, at, rt = result
    set_session_cookie(response, at, rt, datetime.now(UTC) + timedelta(days=AUTH_REFRESH_DAYS))
    return UserResponse(
        user_id=user.user_id, username=user.username, role=user.role, customer_id=user.customer_id
    )


async def refresh(request: Request, response: Response) -> UserResponse:
    """New access and refresh tokens from the cookie's refresh token, even if the access token expired."""
    cookie = request.cookies.get(AUTH_COOKIE_NAME)
    tokens = unseal(cookie) if cookie else None
    result = await run_in_threadpool(_rotate, tokens[1]) if tokens else None
    if result is None:
        clear_session_cookie(response)
        raise HTTPException(status_code=401, detail="Session expired. Log in again.", headers=dict(response.headers))
    user, at, rt, session_ends = result
    set_session_cookie(response, at, rt, session_ends)
    return UserResponse(
        user_id=user.user_id, username=user.username, role=user.role, customer_id=user.customer_id
    )


async def logout(request: Request, response: Response) -> None:
    await run_in_threadpool(_logout, request.state.refresh_token)
    clear_session_cookie(response)


def me(request: Request) -> UserResponse:
    user = request.state.user
    return UserResponse(
        user_id=user.user_id, username=user.username, role=user.role, customer_id=user.customer_id
    )
