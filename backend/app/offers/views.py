"""Offer views: recording them (10-minute rule) and summarising them for insights."""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import distinct, func, select
from sqlalchemy.orm import Session

from app.models import Offer, OfferView, User

# Opening the same offer again within this window doesn't count as a new view.
REPEAT_WINDOW = timedelta(minutes=10)
VIEWER_LIST_LIMIT = 100


def record_view(db: Session, offer_id: int, user_id: int, now: datetime | None = None) -> bool:
    """Record a view unless this customer viewed the offer within REPEAT_WINDOW. Returns True if counted."""
    now = now or datetime.now(UTC)
    recent = db.scalar(
        select(OfferView.id)
        .where(
            OfferView.offer_id == offer_id,
            OfferView.user_id == user_id,
            OfferView.viewed_at > now - REPEAT_WINDOW,
        )
        .limit(1)
    )
    if recent is not None:
        return False
    db.add(OfferView(offer_id=offer_id, user_id=user_id, viewed_at=now))
    db.commit()
    return True


def counts_for(db: Session, offer_ids: list[int]) -> dict[int, tuple[int, int]]:
    """offer_id -> (views, unique viewers). Offers with no views are missing (treat as 0, 0)."""
    if not offer_ids:
        return {}
    rows = db.execute(
        select(OfferView.offer_id, func.count(), func.count(distinct(OfferView.user_id)))
        .where(OfferView.offer_id.in_(offer_ids))
        .group_by(OfferView.offer_id)
    )
    return {offer_id: (views, viewers) for offer_id, views, viewers in rows}


def totals(db: Session, shop_id: int | None = None) -> tuple[int, int]:
    """(views, unique viewers) for the whole platform, or for one shop's offers."""
    query = select(func.count(OfferView.id), func.count(distinct(OfferView.user_id)))
    if shop_id is not None:
        query = query.join(Offer, Offer.id == OfferView.offer_id).where(Offer.shop_id == shop_id)
    views, viewers = db.execute(query).one()
    return views or 0, viewers or 0


@dataclass
class ViewerSummary:
    user: User
    views: int
    first_viewed: datetime
    last_viewed: datetime


def viewer_summaries(db: Session, offer_id: int, limit: int = VIEWER_LIST_LIMIT) -> list[ViewerSummary]:
    """Customers who viewed the offer, most recent first."""
    last = func.max(OfferView.viewed_at)
    rows = db.execute(
        select(User, func.count(OfferView.id), func.min(OfferView.viewed_at), last)
        .join(OfferView, OfferView.user_id == User.id)
        .where(OfferView.offer_id == offer_id)
        .group_by(User.id)
        .order_by(last.desc())
        .limit(limit)
    ).all()
    return [ViewerSummary(user, views, first, last_seen) for user, views, first, last_seen in rows]


NO_AREA = "Area not given"


def viewers_by_area(db: Session, offer_ids: list[int]) -> list[tuple[str, int, int]]:
    """(area, views, unique viewers) for the given offers, most views first."""
    if not offer_ids:
        return []
    area = func.coalesce(func.nullif(func.trim(User.area), ""), NO_AREA)
    views = func.count(OfferView.id)
    rows = db.execute(
        select(area, views, func.count(distinct(OfferView.user_id)))
        .join(User, User.id == OfferView.user_id)
        .where(OfferView.offer_id.in_(offer_ids))
        .group_by(area)
        .order_by(views.desc(), area)
    ).all()
    return [(a, v, p) for a, v, p in rows]


@dataclass
class RecentViewer:
    user: User
    offer: Offer
    views: int
    last_viewed: datetime


def recent_viewers(db: Session, shop_id: int, limit: int = 20) -> list[RecentViewer]:
    """Latest (customer, offer) pairs across one shop's offers, most recent first."""
    last = func.max(OfferView.viewed_at)
    rows = db.execute(
        select(User, Offer, func.count(OfferView.id), last)
        .join(OfferView, OfferView.user_id == User.id)
        .join(Offer, Offer.id == OfferView.offer_id)
        .where(Offer.shop_id == shop_id)
        .group_by(User.id, Offer.id)
        .order_by(last.desc())
        .limit(limit)
    ).all()
    return [RecentViewer(user, offer, views, last_seen) for user, offer, views, last_seen in rows]
