"""Login, session refresh and logout against the `users` and `auth_sessions` tables."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from module_10.auth.tokens import (
    CurrentUser,
    hash_refresh_token,
    new_access_token,
    new_refresh_token,
)
from module_10.config import AUTH_REFRESH_DAYS
from module_10.db.models import AuthSession, User
from module_10.lib.passwords import hash_password, verify_password

# Checked when the username does not exist, so a wrong username takes as long as a wrong password.
_DUMMY_HASH = hash_password("not-a-real-password")


def _current(user: User) -> CurrentUser:
    return CurrentUser(user.user_id, user.username, user.role, user.customer_id)


def login(db: Session, username: str, password: str) -> tuple[CurrentUser, str, str] | None:
    """Check the password and open a session. Returns (user, access token, refresh token) or None."""
    user = db.scalar(select(User).where(User.username == username))
    ok = verify_password(password, user.password_hash if user else _DUMMY_HASH)
    if not user or not ok:
        return None
    rt = new_refresh_token()
    now = datetime.now(UTC)
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.user_id, AuthSession.expires_at < now))
    db.add(
        AuthSession(
            user_id=user.user_id,
            token_hash=hash_refresh_token(rt),
            expires_at=now + timedelta(days=AUTH_REFRESH_DAYS),
        )
    )
    db.commit()
    current = _current(user)
    return current, new_access_token(current), rt


def refresh(db: Session, rt: str) -> tuple[CurrentUser, str, datetime] | None:
    """Trade a valid refresh token for a new access token. Returns (user, access token, session end)."""
    session = db.scalar(select(AuthSession).where(AuthSession.token_hash == hash_refresh_token(rt)))
    if not session or session.expires_at <= datetime.now(UTC):
        return None
    user = db.get(User, session.user_id)
    if not user:
        return None
    current = _current(user)
    return current, new_access_token(current), session.expires_at


def rotate(db: Session, rt: str) -> tuple[CurrentUser, str, str, datetime] | None:
    """Swap a refresh token for a brand-new pair: a new access token and a new refresh token.

    The old session row is deleted in the same statement that finds it, so a refresh token can be used only
    once. Returns (user, access token, refresh token, session end), or None if `rt` is unknown or expired.
    """
    now = datetime.now(UTC)
    row = db.execute(
        delete(AuthSession)
        .where(AuthSession.token_hash == hash_refresh_token(rt))
        .returning(AuthSession.user_id, AuthSession.expires_at)
    ).first()
    if row is None or row.expires_at <= now:
        db.commit()
        return None
    user = db.get(User, row.user_id)
    if user is None:
        db.commit()
        return None
    new_rt = new_refresh_token()
    ends = now + timedelta(days=AUTH_REFRESH_DAYS)
    db.add(AuthSession(user_id=user.user_id, token_hash=hash_refresh_token(new_rt), expires_at=ends))
    db.commit()
    current = _current(user)
    return current, new_access_token(current), new_rt, ends


def logout(db: Session, rt: str) -> None:
    db.execute(delete(AuthSession).where(AuthSession.token_hash == hash_refresh_token(rt)))
    db.commit()
