from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..deps import RateLimiter, get_current_user
from ..models import Bookmark, CompletedLesson, DrillStat, QuizResult, ReportAuthor, User
from ..schemas import DeleteAccountIn, LoginIn, RegisterIn, TokenOut, UserOut
from ..security import burn_time_like_a_login, create_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["accounts"])

register_limit = RateLimiter(limit=10, window=3600)    # new accounts per visitor per hour
login_limit = RateLimiter(limit=8, window=600)         # login tries per visitor and email per 10 minutes
delete_limit = RateLimiter(limit=5, window=600)


def _user_out(user: User) -> UserOut:
    return UserOut(id=user.id, email=user.email, name=user.name, is_admin=user.id in settings.admin_ids)


def _ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


@router.post("/register", response_model=TokenOut, status_code=201)
def register(body: RegisterIn, request: Request, db: Session = Depends(get_db)):
    register_limit.check(_ip(request), "Too many sign-ups from this device. Please try again later.")
    if db.scalar(select(User.id).where(User.email == body.email)):
        raise HTTPException(409, "An account with this email already exists. Try logging in.")
    user = User(email=body.email, name=body.name or body.email.split("@")[0], password_hash=hash_password(body.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError:           # two sign-ups with the same email at the same moment
        db.rollback()
        raise HTTPException(409, "An account with this email already exists. Try logging in.")
    return TokenOut(token=create_token(user.id), user=_user_out(user))


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    key = f"{_ip(request)}:{body.email}"
    login_limit.check(key, "Too many login attempts. Please wait a few minutes and try again.")
    user = db.scalar(select(User).where(User.email == body.email))
    if user is None:
        burn_time_like_a_login()
        raise HTTPException(401, "Incorrect email or password.")
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Incorrect email or password.")
    login_limit.reset(key)
    return TokenOut(token=create_token(user.id), user=_user_out(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return _user_out(user)


@router.post("/delete-account", status_code=204)
def delete_account(body: DeleteAccountIn, request: Request, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Permanently deletes the account and all its progress. Problem reports stay, but become anonymous."""
    delete_limit.check(f"{_ip(request)}:{user.id}", "Too many attempts. Please wait a few minutes.")
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(403, "Incorrect password.")   # 403, not 401: the login itself is fine, so the browser must not log out
    for model in (QuizResult, Bookmark, CompletedLesson, ReportAuthor):
        db.execute(delete(model).where(model.user_id == user.id))
    db.execute(delete(DrillStat).where(DrillStat.user_id == user.id))
    db.delete(user)
    db.commit()
