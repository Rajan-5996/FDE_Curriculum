"""Encryption of the session cookie.

The cookie holds one token that wraps both the access token (`at`) and the refresh token (`rt`). It is
encrypted with AES-256-GCM, so the browser can neither read nor change it. Two keys are derived from
AUTH_SECRET with HKDF: one encrypts the cookie, the other signs the access token.
"""

import base64
import json
import os

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from module_10.config import AUTH_SECRET

VERSION = "v1"


def _derive(purpose: bytes) -> bytes:
    if len(AUTH_SECRET) < 32:
        raise RuntimeError("Set AUTH_SECRET in server/.env: at least 32 random characters")
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=purpose).derive(AUTH_SECRET.encode())


def jwt_key() -> bytes:
    return _derive(b"module-10 access token signing")


def seal(at: str, rt: str) -> str:
    """Encrypt both tokens into the single value stored in the `_ras` cookie."""
    nonce = os.urandom(12)
    body = json.dumps({"at": at, "rt": rt}, separators=(",", ":")).encode()
    sealed = AESGCM(_derive(b"module-10 cookie encryption")).encrypt(nonce, body, VERSION.encode())
    return f"{VERSION}.{base64.urlsafe_b64encode(nonce + sealed).decode().rstrip('=')}"


def unseal(cookie: str) -> tuple[str, str] | None:
    """Decrypt the cookie. Returns (at, rt), or None if it is not a token we issued or was changed."""
    try:
        version, _, encoded = cookie.partition(".")
        if version != VERSION or not encoded:
            return None
        raw = base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))
        body = AESGCM(_derive(b"module-10 cookie encryption")).decrypt(raw[:12], raw[12:], VERSION.encode())
        data = json.loads(body)
        return data["at"], data["rt"]
    except (InvalidTag, ValueError, KeyError, TypeError):
        return None
