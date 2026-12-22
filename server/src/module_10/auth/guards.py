"""The login check that every protected route runs first (the project's `access_guard` middleware).

For each request it:
1. reads the `_ras` cookie and decrypts it into the access token (at) and refresh token (rt);
2. accepts the request if `at` is valid: the user comes from the token, with no database call;
3. if `at` has expired, asks the database whether `rt` is still a live session; if so it issues a new
   `at` and sets a fresh cookie on the response, and the request carries on;
4. otherwise answers 401. A valid login with the wrong role gets 403.

The user is left in `request.state.user` for the controller.
"""

from datetime import UTC, datetime

from fastapi import HTTPException, Request, Response
from starlette.concurrency import run_in_threadpool

from module_10.auth import service
from module_10.auth.crypto import seal, unseal
from module_10.auth.tokens import CurrentUser, read_access_token
from module_10.config import AUTH_COOKIE_NAME, AUTH_COOKIE_SAMESITE, AUTH_COOKIE_SECURE
from module_10.db.session import SessionLocal
from module_10.lib.route import access_guard

UNAUTHORIZED = HTTPException(status_code=401, detail="Not logged in")


def set_session_cookie(response: Response, at: str, rt: str, session_ends: datetime) -> None:
    max_age = max(int((session_ends - datetime.now(UTC)).total_seconds()), 0)
    response.set_cookie(
        AUTH_COOKIE_NAME,
        seal(at, rt),
        max_age=max_age,
        path="/",
        secure=AUTH_COOKIE_SECURE,
        httponly=True,
        samesite=AUTH_COOKIE_SAMESITE,
    )


def clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        AUTH_COOKIE_NAME, path="/", secure=AUTH_COOKIE_SECURE, httponly=True, samesite=AUTH_COOKIE_SAMESITE
    )


def _refresh(rt: str):
    with SessionLocal() as db:
        return service.refresh(db, rt)


async def _authenticate(request: Request, response: Response) -> CurrentUser:
    cookie = request.cookies.get(AUTH_COOKIE_NAME)
    tokens = unseal(cookie) if cookie else None
    if not tokens:
        raise UNAUTHORIZED
    at, rt = tokens
    user, expired = read_access_token(at)
    if user is None and expired:
        refreshed = await run_in_threadpool(_refresh, rt)
        if refreshed is None:
            raise UNAUTHORIZED
        user, new_at, session_ends = refreshed
        set_session_cookie(response, new_at, rt, session_ends)
    if user is None:
        raise UNAUTHORIZED
    request.state.user = user
    request.state.refresh_token = rt
    return user


@access_guard
async def require_session(request: Request, response: Response) -> None:
    """Any logged-in user."""
    await _authenticate(request, response)


@access_guard
async def require_user(request: Request, response: Response) -> None:
    """A logged-in `user`: someone who talks to the agent. Admins are refused."""
    user = await _authenticate(request, response)
    if user.role != "user" or not user.customer_id:
        raise HTTPException(status_code=403, detail="Only customers can use the chat")


@access_guard
async def require_chat(request: Request, response: Response) -> None:
    """A logged-in customer or admin: both may talk to the assistant, each with their own intents and tools."""
    user = await _authenticate(request, response)
    if user.role == "user" and not user.customer_id:
        raise HTTPException(status_code=403, detail="Only customers can use the chat")


def chat_owner(user: CurrentUser) -> str:
    """Whose chats these are: the customer id, or for an admin an id of their own. Never taken from a request."""
    return user.customer_id if user.role == "user" and user.customer_id else f"admin_{user.user_id}"


@access_guard
async def require_admin(request: Request, response: Response) -> None:
    """A logged-in `admin`: the one who approves or rejects."""
    user = await _authenticate(request, response)
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admins only")
