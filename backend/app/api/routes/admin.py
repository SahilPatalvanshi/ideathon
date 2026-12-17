"""Admin-only endpoints: stats and user management."""

from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import distinct, func, or_, select, update
from sqlalchemy.orm import joinedload

from app.api.deps import AdminUser, DbSession
from app.core.security import hash_password
from app.models import Offer, OfferView, Reel, RefreshToken, Role, Shop, User
from app.offers.serialize import offer_out, with_counts
from app.offers.views import totals as view_totals
from app.offers.views import viewer_summaries
from app.schemas import (
    AdminCreateIn,
    AdminOfferPage,
    AdminStats,
    AdminUserUpdateIn,
    AdminViewerOut,
    AdminViewerPage,
    UserOut,
    UserPage,
)

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/stats", response_model=AdminStats)
def stats(_: AdminUser, db: DbSession) -> AdminStats:
    today = date.today()
    by_role = {r.value: 0 for r in Role}
    for role, count in db.execute(select(User.role, func.count()).group_by(User.role)):
        by_role[role.value] = count

    active_users = db.scalar(select(func.count()).where(User.is_active.is_(True))) or 0
    total_users = sum(by_role.values())
    week_ago = datetime.now(UTC) - timedelta(days=7)
    views, viewers = view_totals(db)

    return AdminStats(
        users_by_role=by_role,
        active_users=active_users,
        inactive_users=total_users - active_users,
        shops=db.scalar(select(func.count(Shop.id))) or 0,
        reels=db.scalar(select(func.count(Reel.id))) or 0,
        active_offers=db.scalar(
            select(func.count(Offer.id)).where(Offer.start_date <= today, Offer.end_date >= today)
        ) or 0,
        expired_offers=db.scalar(select(func.count(Offer.id)).where(Offer.end_date < today)) or 0,
        signups_last_7_days=db.scalar(select(func.count(User.id)).where(User.created_at >= week_ago)) or 0,
        offer_views=views,
        offer_viewers=viewers,
        recent_users=[
            UserOut.model_validate(u)
            for u in db.scalars(select(User).order_by(User.created_at.desc(), User.id.desc()).limit(6))
        ],
    )


@router.get("/users", response_model=UserPage)
def list_users(
    _: AdminUser,
    db: DbSession,
    role: Role | None = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> UserPage:
    query = select(User)
    if role:
        query = query.where(User.role == role)
    if q:
        like = f"%{q.strip()}%"
        query = query.where(or_(User.email.ilike(like), User.full_name.ilike(like), User.area.ilike(like)))

    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    users = db.scalars(
        query.order_by(User.created_at.desc(), User.id.desc()).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return UserPage(items=[UserOut.model_validate(u) for u in users], total=total, page=page, page_size=page_size)


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_admin(data: AdminCreateIn, _: AdminUser, db: DbSession) -> User:
    email = data.email.lower()
    if db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    user = User(
        email=email,
        password_hash=hash_password(data.password),
        full_name=data.full_name.strip(),
        phone=data.phone,
        role=Role.ADMIN,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: AdminUserUpdateIn, admin: AdminUser, db: DbSession) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    if user.id == admin.id and (data.is_active is False or (data.role and data.role != Role.ADMIN)):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You can't deactivate or demote your own account")
    if user.role == Role.SHOPKEEPER and data.role and data.role != Role.SHOPKEEPER and user.shop:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "This shopkeeper still owns a shop. Remove the shop before changing the role."
        )

    role_changed = data.role is not None and data.role != user.role
    if data.is_active is not None:
        user.is_active = data.is_active
    if data.role is not None:
        user.role = data.role

    if data.is_active is False or role_changed:
        # Sign the user out everywhere so the change applies right away.
        db.execute(
            update(RefreshToken)
            .where(RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None))
            .values(revoked_at=datetime.now(UTC))
        )
    db.commit()
    db.refresh(user)
    return user


# ---------- offer insights ----------

OfferSort = Literal["views", "viewers", "end_date"]


@router.get("/offers", response_model=AdminOfferPage)
def offer_insights(
    _: AdminUser,
    db: DbSession,
    q: Annotated[str | None, Query(max_length=100)] = None,
    sort: OfferSort = "views",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> AdminOfferPage:
    views_col = func.count(OfferView.id).label("views")
    viewers_col = func.count(distinct(OfferView.user_id)).label("viewers")
    query = (
        select(Offer, views_col, viewers_col)
        .join(Shop, Shop.id == Offer.shop_id)
        .outerjoin(OfferView, OfferView.offer_id == Offer.id)
        .group_by(Offer.id)
        .options(joinedload(Offer.shop))
    )
    if q:
        like = f"%{q.strip()}%"
        query = query.where(or_(Offer.title.ilike(like), Shop.name.ilike(like)))
    order = {
        "views": (views_col.desc(), viewers_col.desc()),
        "viewers": (viewers_col.desc(), views_col.desc()),
        "end_date": (Offer.end_date.asc(),),
    }[sort]
    total = db.scalar(select(func.count()).select_from(query.with_only_columns(Offer.id).subquery())) or 0
    rows = db.execute(query.order_by(*order, Offer.id).offset((page - 1) * page_size).limit(page_size)).unique().all()

    today = date.today()
    items = []
    for offer, views, viewers in rows:
        item = offer_out(offer, today)
        item.views, item.viewers = views, viewers
        items.append(item)
    total_views, total_viewers = view_totals(db)
    return AdminOfferPage(
        items=items, total=total, page=page, page_size=page_size,
        totals={"views": total_views, "viewers": total_viewers, "offers_viewed": db.scalar(
            select(func.count(distinct(OfferView.offer_id)))) or 0},
    )


@router.get("/offers/{offer_id}/viewers", response_model=AdminViewerPage)
def offer_viewers(offer_id: int, _: AdminUser, db: DbSession) -> AdminViewerPage:
    offer = db.scalar(select(Offer).where(Offer.id == offer_id).options(joinedload(Offer.shop)))
    if offer is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Offer not found")
    [item] = with_counts(db, [offer_out(offer, date.today())])
    viewers = [
        AdminViewerOut(
            user_id=v.user.id, full_name=v.user.full_name, email=v.user.email, phone=v.user.phone,
            area=v.user.area, is_active=v.user.is_active, views=v.views,
            first_viewed=v.first_viewed, last_viewed=v.last_viewed,
        )
        for v in viewer_summaries(db, offer.id)
    ]
    return AdminViewerPage(offer=item, views=item.views or 0, viewers=item.viewers or 0, items=viewers)
