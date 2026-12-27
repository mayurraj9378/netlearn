"""Passwords and login tokens.

- Passwords: scrypt (memory-hard) with a random salt per user. The password itself is never stored.
- Login token: a signed JWT (HS256) that expires. Only the algorithm we expect is accepted.
"""
import hashlib
import hmac
import os
import secrets
import time
from pathlib import Path

import jwt

from .config import settings

_N, _R, _P = 2**15, 8, 3
_MAXMEM = 64 * 1024 * 1024
_SECRET_FILE = Path(__file__).resolve().parents[1] / ".secret_key"
_secret_cache: str | None = None


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    dk = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, maxmem=_MAXMEM, dklen=32)
    return f"scrypt${_N}${_R}${_P}${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        scheme, n, r, p, salt_hex, hash_hex = stored.split("$")
        if scheme != "scrypt":
            return False
        dk = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt_hex), n=int(n), r=int(r), p=int(p), maxmem=_MAXMEM, dklen=32)
        return hmac.compare_digest(dk.hex(), hash_hex)
    except (ValueError, TypeError):
        return False


_dummy_hash: str | None = None


def burn_time_like_a_login() -> None:
    """Called when the email is unknown, so 'no such user' takes as long as 'wrong password'."""
    global _dummy_hash
    if _dummy_hash is None:
        _dummy_hash = hash_password("not-a-real-password")
    verify_password("another-wrong-password", _dummy_hash)


def secret_key() -> str:
    global _secret_cache
    if settings.secret_key:
        return settings.secret_key
    if _secret_cache:
        return _secret_cache
    try:
        if _SECRET_FILE.exists():
            _secret_cache = _SECRET_FILE.read_text().strip()
        if not _secret_cache:
            _secret_cache = secrets.token_urlsafe(48)
            _SECRET_FILE.write_text(_secret_cache)
            try:
                os.chmod(_SECRET_FILE, 0o600)
            except OSError:
                pass
    except OSError:
        _secret_cache = _secret_cache or secrets.token_urlsafe(48)  # read-only disk: key lives until restart
    return _secret_cache


def create_token(user_id: int) -> str:
    now = int(time.time())
    return jwt.encode({"sub": str(user_id), "iat": now, "exp": now + settings.access_token_days * 86400}, secret_key(), algorithm="HS256")


def read_token(token: str) -> int | None:
    """Return the user id inside a valid token, or None for anything wrong (bad signature, expired, wrong algorithm...)."""
    try:
        data = jwt.decode(token, secret_key(), algorithms=["HS256"], options={"require": ["exp", "sub"]})
        return int(data["sub"])
    except (jwt.PyJWTError, ValueError, KeyError, TypeError):
        return None
