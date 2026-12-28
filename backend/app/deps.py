import time
from collections import defaultdict, deque

from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from .db import get_db
from .models import User
from .security import read_token


def get_optional_user(authorization: str | None = Header(default=None), db: Session = Depends(get_db)) -> User | None:
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None
    user_id = read_token(token.strip())
    return db.get(User, user_id) if user_id else None


def get_current_user(user: User | None = Depends(get_optional_user)) -> User:
    if user is None:
        raise HTTPException(401, "Please log in.", headers={"WWW-Authenticate": "Bearer"})
    return user


class RateLimiter:
    """Simple in-memory limit: at most `limit` hits per `window` seconds for each key. Nothing is stored in the database."""

    def __init__(self, limit: int, window: int):
        self.limit, self.window = limit, window
        self.hits: dict[str, deque] = defaultdict(deque)

    def check(self, key: str, message: str) -> None:
        now = time.monotonic()
        q = self.hits[key]
        while q and now - q[0] > self.window:
            q.popleft()
        if len(q) >= self.limit:
            raise HTTPException(429, message)
        q.append(now)

    def reset(self, key: str | None = None) -> None:
        if key is None:
            self.hits.clear()
        else:
            self.hits.pop(key, None)


def get_admin_user(user: User = Depends(get_current_user)) -> User:
    """Only accounts whose ID is listed in ADMIN_USER_IDS (set on the server) may use the admin API."""
    from .config import settings

    if user.id not in settings.admin_ids:
        raise HTTPException(403, "Admins only.")
    return user
