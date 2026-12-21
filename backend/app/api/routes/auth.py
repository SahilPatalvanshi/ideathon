"""Signup, login, refresh, logout and the current user's profile."""

from datetime import UTC, datetime
from typing import Annotated

import jwt
from fastapi import APIRouter, Cookie, File, HTTPException, Response, UploadFile, status
from sqlalchemy import func, select, update

from app.api.deps import ACCESS_COOKIE, REFRESH_COOKIE, CurrentUser, DbSession
from app.core.config import get_settings
from app.core.security import create_token, decode_token, hash_password, verify_password
from app.models import RefreshToken, Role, User
from app.schemas import LoginIn, ProfileUpdateIn, RegisterIn, UserOut
from app.users import photos

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_auth_cookies(response: Response, db: DbSession, user: User) -> None:
    """Issue a new access + refresh token pair and store them in httpOnly cookies."""
    settings = get_settings()
    access, _, access_exp = create_token(user_id=user.id, role=user.role.value, token_type="access")
    refresh, jti, refresh_exp = create_token(user_id=user.id, role=user.role.value, token_type="refresh")
    db.add(RefreshToken(jti=jti, user_id=user.id, expires_at=refresh_exp))

    common = {"httponly": True, "secure": settings.cookie_secure, "samesite": "lax", "path": "/"}
    response.set_cookie(ACCESS_COOKIE, access, expires=access_exp, **common)
    response.set_cookie(REFRESH_COOKIE, refresh, expires=refresh_exp, **common)


def _clear_auth_cookies(response: Response) -> None:
    for name in (ACCESS_COOKIE, REFRESH_COOKIE):
        response.delete_cookie(name, path="/")


@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(data: RegisterIn, response: Response, db: DbSession) -> User:
    email = data.email.lower()
    if db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")

    user = User(
        email=email,
        password_hash=hash_password(data.password),
        full_name=data.full_name,
        phone=data.phone,
        area=data.area,
        city=data.city,
        role=Role(data.role),
        last_login_at=datetime.now(UTC),
    )
    db.add(user)
    db.flush()
    _set_auth_cookies(response, db, user)  # signed in straight after signup
    db.commit()
    return user


@router.post("/login", response_model=UserOut)
def login(data: LoginIn, response: Response, db: DbSession) -> User:
    user = db.scalar(select(User).where(func.lower(User.email) == data.email.lower()))
    if not verify_password(data.password, user.password_hash if user else None):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong email or password")
    assert user is not None
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This account has been deactivated. Contact the admin.")

    user.last_login_at = datetime.now(UTC)
    _set_auth_cookies(response, db, user)
    db.commit()
    return user


@router.post("/refresh", response_model=UserOut)
def refresh(
    response: Response,
    db: DbSession,
    refresh_token: Annotated[str | None, Cookie(alias=REFRESH_COOKIE)] = None,
) -> User:
    def fail() -> HTTPException:
        _clear_auth_cookies(response)
        return HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired, please log in again")

    if not refresh_token:
        raise fail()
    try:
        payload = decode_token(refresh_token, "refresh")
    except jwt.InvalidTokenError:
        raise fail() from None

    stored = db.get(RefreshToken, payload["jti"])
    now = datetime.now(UTC)
    if stored is None:
        raise fail()
    if stored.revoked_at is not None:
        # A revoked token was used again: it may have been stolen. End every session of this user.
        db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == stored.user_id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=now)
        )
        db.commit()
        raise fail()

    user = db.get(User, stored.user_id)
    if user is None or not user.is_active:
        raise fail()

    stored.revoked_at = now  # rotation: each refresh token works once
    _set_auth_cookies(response, db, user)
    db.commit()
    return user


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    db: DbSession,
    refresh_token: Annotated[str | None, Cookie(alias=REFRESH_COOKIE)] = None,
) -> Response:
    if refresh_token:
        try:
            payload = decode_token(refresh_token, "refresh")
            stored = db.get(RefreshToken, payload["jti"])
            if stored and stored.revoked_at is None:
                stored.revoked_at = datetime.now(UTC)
                db.commit()
        except jwt.InvalidTokenError:
            pass
    response.status_code = status.HTTP_204_NO_CONTENT
    _clear_auth_cookies(response)
    return response


@router.get("/me", response_model=UserOut)
def me(user: CurrentUser) -> User:
    return user


@router.patch("/me", response_model=UserOut)
def update_me(data: ProfileUpdateIn, user: CurrentUser, db: DbSession) -> User:
    for field, value in data.model_dump(exclude_unset=True).items():
        if field in ("full_name", "city", "interests") and value is None:
            continue
        if isinstance(value, str):
            value = value.strip() or None
        if field in ("full_name", "city") and value is None:
            continue  # required fields can't be blanked
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user


@router.post("/me/photo", response_model=UserOut)
async def upload_my_photo(file: Annotated[UploadFile, File()], user: CurrentUser, db: DbSession) -> User:
    """Set or replace the profile photo (spec 016 FR-002). The old file is removed after the swap."""
    try:
        name = await photos.save_photo(file)
    except photos.PhotoError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    old, user.photo_file = user.photo_file, name
    db.commit()
    db.refresh(user)
    photos.delete_photo(old)
    return user


@router.delete("/me/photo", response_model=UserOut)
def remove_my_photo(user: CurrentUser, db: DbSession) -> User:
    old, user.photo_file = user.photo_file, None
    db.commit()
    db.refresh(user)
    photos.delete_photo(old)
    return user
