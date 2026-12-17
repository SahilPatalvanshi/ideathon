"""Request dependencies: the current user and role checks."""

from collections.abc import Callable
from typing import Annotated

import jwt
from fastapi import Cookie, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import decode_token
from app.db import get_db
from app.models import Role, User

ACCESS_COOKIE = "access_token"
REFRESH_COOKIE = "refresh_token"

DbSession = Annotated[Session, Depends(get_db)]

_unauthorized = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Not logged in or session expired",
)


def get_current_user(
    db: DbSession,
    access_token: Annotated[str | None, Cookie(alias=ACCESS_COOKIE)] = None,
) -> User:
    if not access_token:
        raise _unauthorized
    try:
        payload = decode_token(access_token, "access")
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError, ValueError):
        raise _unauthorized from None

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise _unauthorized
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_roles(*roles: Role) -> Callable[[User], User]:
    """Dependency that allows only the given roles (401 if logged out, 403 if wrong role)."""

    def checker(user: CurrentUser) -> User:
        if user.role not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You don't have access to this page",
            )
        return user

    return checker


AdminUser = Annotated[User, Depends(require_roles(Role.ADMIN))]
ShopkeeperUser = Annotated[User, Depends(require_roles(Role.SHOPKEEPER))]
CustomerUser = Annotated[User, Depends(require_roles(Role.CUSTOMER))]
