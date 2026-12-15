"""Access token (`at`: a short-lived signed JWT) and refresh token (`rt`: a random string)."""

import hashlib
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import jwt

from module_10.auth.crypto import jwt_key
from module_10.config import AUTH_ACCESS_MINUTES

ALGORITHM = "HS256"


@dataclass(frozen=True)
class CurrentUser:
    user_id: int
    username: str
    role: str
    customer_id: str | None


def new_access_token(user: CurrentUser) -> str:
    now = datetime.now(UTC)
    claims = {
        "sub": str(user.user_id),
        "usr": user.username,
        "role": user.role,
        "cid": user.customer_id,
        "iat": now,
        "jti": secrets.token_hex(8),  # makes every access token unique, even within the same second
        "exp": now + timedelta(minutes=AUTH_ACCESS_MINUTES),
    }
    return jwt.encode(claims, jwt_key(), algorithm=ALGORITHM)


def read_access_token(at: str) -> tuple[CurrentUser | None, bool]:
    """Returns (user, expired). A bad signature gives (None, False); an expired token (None, True)."""
    try:
        claims = jwt.decode(at, jwt_key(), algorithms=[ALGORITHM], options={"require": ["exp", "sub"]})
    except jwt.ExpiredSignatureError:
        return None, True
    except jwt.PyJWTError:
        return None, False
    return CurrentUser(int(claims["sub"]), claims["usr"], claims["role"], claims.get("cid")), False


def new_refresh_token() -> str:
    return secrets.token_urlsafe(48)


def hash_refresh_token(rt: str) -> str:
    """What the database stores: the token itself is never saved."""
    return hashlib.sha256(rt.encode()).hexdigest()
