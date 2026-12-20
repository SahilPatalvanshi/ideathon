"""Turn Reel rows into ReelOut for each audience (spec 012)."""

from collections.abc import Sequence
from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.models import Offer, Reel, ReelLike, ReelProduct, ReelReport, Save, Shop, User
from app.offers.serialize import offer_out
from app.schemas import ReelOut, ReelProductOut, ReelShop


def reel_load_options():
    """Eager loads every serializer needs, so a page of reels is a handful of queries."""
    return (
        joinedload(Reel.shop).joinedload(Shop.category),
        joinedload(Reel.offer).joinedload(Offer.shop),
        selectinload(Reel.product_links).joinedload(ReelProduct.item),
    )


def visible_to_customers():
    """Live reels of shops whose owner account is active: the only reels customers may see."""
    return (
        select(Reel)
        .join(Shop, Shop.id == Reel.shop_id)
        .join(User, User.id == Shop.owner_id)
        .where(Reel.status == "live", User.is_active.is_(True))
    )


def reel_out(
    reel: Reel,
    today: date,
    *,
    for_customer: bool,
    saves: int = 0,
    liked: bool = False,
    saved: bool = False,
    reported: bool = False,
    open_reports: int = 0,
    distance_m: int | None = None,
) -> ReelOut:
    shop = reel.shop
    offer = offer_out(reel.offer, today) if reel.offer else None
    # Customers never see an offer that isn't running today (constitution III).
    if for_customer and offer is not None and not offer.is_active:
        offer = None
    products = [
        ReelProductOut(id=link.item.id, name=link.item.name, price_type=link.item.price_type,
                       price=link.item.price, image_url=link.item.image_url)
        for link in reel.product_links
        if link.item is not None and (link.item.is_visible or not for_customer)
    ]
    has_media = reel.status in ("live", "hidden") and reel.video_file
    return ReelOut(
        id=reel.id,
        status=reel.status,
        caption=reel.caption,
        error=reel.error if not for_customer else None,
        video_url=f"/api/reels/{reel.id}/video" if has_media else None,
        thumbnail_url=f"/api/reels/{reel.id}/thumbnail" if reel.thumbnail_file else None,
        duration_seconds=reel.duration_seconds,
        created_at=reel.created_at,
        shop_id=reel.shop_id,
        shop_name=shop.name if shop else None,
        shop=ReelShop(
            id=shop.id, name=shop.name, area=shop.area, logo_url=shop.logo_url,
            category_name=shop.category.name if shop.category else None,
            category_slug=shop.category.slug if shop.category else None,
        ) if shop else None,
        distance_m=distance_m,
        offer=offer,
        products=products,
        views=reel.views,
        likes=reel.likes,
        saves=saves,
        comments=reel.comments_count,
        shares=reel.shares,
        liked=liked,
        saved=saved,
        reported=reported,
        open_reports=open_reports,
    )


def save_counts(db: Session, reel_ids: Sequence[int]) -> dict[int, int]:
    if not reel_ids:
        return {}
    rows = db.execute(
        select(Save.reel_id, func.count()).where(Save.reel_id.in_(reel_ids)).group_by(Save.reel_id)
    ).all()
    return {reel_id: n for reel_id, n in rows}


def open_report_counts(db: Session, reel_ids: Sequence[int]) -> dict[int, int]:
    if not reel_ids:
        return {}
    rows = db.execute(
        select(ReelReport.reel_id, func.count())
        .where(ReelReport.reel_id.in_(reel_ids), ReelReport.status == "open")
        .group_by(ReelReport.reel_id)
    ).all()
    return {reel_id: n for reel_id, n in rows}


def customer_flags(db: Session, user_id: int, reel_ids: Sequence[int]) -> tuple[set[int], set[int], set[int]]:
    """Which of these reels the customer liked, saved and reported."""
    if not reel_ids:
        return set(), set(), set()
    liked = set(db.scalars(select(ReelLike.reel_id).where(ReelLike.user_id == user_id, ReelLike.reel_id.in_(reel_ids))))
    saved = set(db.scalars(select(Save.reel_id).where(Save.user_id == user_id, Save.reel_id.in_(reel_ids))))
    reported = set(
        db.scalars(select(ReelReport.reel_id).where(ReelReport.user_id == user_id, ReelReport.reel_id.in_(reel_ids)))
    )
    return liked, saved, reported


def customer_reels_out(
    db: Session, user_id: int, reels: Sequence[Reel], today: date, distances: dict[int, int | None] | None = None
) -> list[ReelOut]:
    ids = [r.id for r in reels]
    liked, saved, reported = customer_flags(db, user_id, ids)
    saves = save_counts(db, ids)
    distances = distances or {}
    return [
        reel_out(r, today, for_customer=True, saves=saves.get(r.id, 0), liked=r.id in liked,
                 saved=r.id in saved, reported=r.id in reported, distance_m=distances.get(r.id))
        for r in reels
    ]


def owner_reels_out(db: Session, reels: Sequence[Reel], today: date) -> list[ReelOut]:
    """For the shop's own owner and for admins: all statuses, error text and open report counts."""
    ids = [r.id for r in reels]
    saves = save_counts(db, ids)
    reports = open_report_counts(db, ids)
    return [
        reel_out(r, today, for_customer=False, saves=saves.get(r.id, 0), open_reports=reports.get(r.id, 0))
        for r in reels
    ]
