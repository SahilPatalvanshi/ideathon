"""Read-only dashboard data for shopkeepers and customers, plus public categories."""

from datetime import date

from fastapi import APIRouter
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload, selectinload

from app.catalog.categories import BY_SLUG as CATEGORY_INFO
from app.api.deps import CustomerUser, DbSession, ShopkeeperUser
from app.models import Category, Offer, Reel, Save, Shop
from app.offers.serialize import offer_out as _offer_out
from app.offers.serialize import with_counts
from app.offers.views import totals as view_totals
from app.schemas import (
    CategoryOut,
    OfferIdeaOut,
    CategoryWithCount,
    CustomerDashboard,
    ReelOut,
    ShopkeeperDashboard,
    ShopOut,
)

router = APIRouter(tags=["dashboards"])


def _reel_out(reel: Reel, today: date, saves: int = 0) -> ReelOut:
    # Built field by field: validating the ORM row directly would try to read reel.offer (an Offer
    # row) as an OfferOut and fail whenever a reel has an offer attached.
    return ReelOut(
        id=reel.id,
        caption=reel.caption,
        video_url=reel.video_url,
        thumbnail_url=reel.thumbnail_url,
        views=reel.views,
        likes=reel.likes,
        saves=saves,
        created_at=reel.created_at,
        shop_id=reel.shop_id,
        shop_name=reel.shop.name if reel.shop else None,
        offer=_offer_out(reel.offer, today) if reel.offer else None,
    )


@router.get("/categories", response_model=list[CategoryOut])
def categories(db: DbSession) -> list[CategoryOut]:
    """The five categories with their kind, examples, offer ideas and suggested row titles (spec 005)."""
    out = []
    for category in db.scalars(select(Category).order_by(Category.sort_order, Category.name)):
        item = CategoryOut.model_validate(category)
        info = CATEGORY_INFO.get(category.slug)
        if info:
            item.tagline = info.tagline
            item.examples = list(info.examples)
            item.offer_ideas = [
                OfferIdeaOut(title=i.title, offer_type=i.offer_type, details=dict(i.details)) for i in info.offer_ideas
            ]
            item.row_suggestions = list(info.row_suggestions)
        out.append(item)
    return out


@router.get("/shopkeeper/dashboard", response_model=ShopkeeperDashboard)
def shopkeeper_dashboard(user: ShopkeeperUser, db: DbSession) -> ShopkeeperDashboard:
    today = date.today()
    shop = db.scalar(
        select(Shop)
        .where(Shop.owner_id == user.id)
        .options(
            joinedload(Shop.category),
            selectinload(Shop.offers).joinedload(Offer.shop),
            selectinload(Shop.reels).joinedload(Reel.offer).joinedload(Offer.shop),
            selectinload(Shop.reels).joinedload(Reel.shop),
        )
    )
    if shop is None:
        zeros = dict.fromkeys(
            ["reels", "views", "likes", "reel_saves", "shop_saves", "active_offers", "expired_offers",
             "offer_views", "offer_viewers"],
            0,
        )
        return ShopkeeperDashboard(shop=None, totals=zeros, reels=[], offers=[])

    reel_ids = [r.id for r in shop.reels]
    reel_saves = dict(
        db.execute(
            select(Save.reel_id, func.count()).where(Save.reel_id.in_(reel_ids)).group_by(Save.reel_id)
        ).all()
    ) if reel_ids else {}

    offer_views, offer_viewers = view_totals(db, shop.id)
    reels = sorted(shop.reels, key=lambda r: r.created_at, reverse=True)
    status_order = {"live": 0, "scheduled": 1, "ended": 2}
    offers = sorted(shop.offers, key=lambda o: (status_order[o.status_on(today)], o.end_date))
    active = sum(o.is_active_on(today) for o in shop.offers)

    return ShopkeeperDashboard(
        shop=ShopOut.model_validate(shop),
        totals={
            "reels": len(reels),
            "views": sum(r.views for r in reels),
            "likes": sum(r.likes for r in reels),
            "reel_saves": sum(reel_saves.values()),
            "shop_saves": db.scalar(select(func.count(Save.id)).where(Save.shop_id == shop.id)) or 0,
            "active_offers": active,
            "expired_offers": sum(o.end_date < today for o in shop.offers),
            "offer_views": offer_views,
            "offer_viewers": offer_viewers,
        },
        reels=[_reel_out(r, today, reel_saves.get(r.id, 0)) for r in reels],
        offers=with_counts(db, [_offer_out(o, today) for o in offers]),
    )


@router.get("/customer/dashboard", response_model=CustomerDashboard)
def customer_dashboard(user: CustomerUser, db: DbSession) -> CustomerDashboard:
    today = date.today()

    cat_rows = db.execute(
        select(Category, func.count(Shop.id))
        .outerjoin(Shop, Shop.category_id == Category.id)
        .group_by(Category.id)
        .order_by(Category.sort_order, Category.name)
    ).all()

    offers = db.scalars(
        select(Offer)
        .where(Offer.start_date <= today, Offer.end_date >= today)
        .options(joinedload(Offer.shop))
        .order_by(Offer.end_date, Offer.id)
        .limit(6)
    ).all()

    reels = db.scalars(
        select(Reel)
        .options(joinedload(Reel.shop), joinedload(Reel.offer).joinedload(Offer.shop))
        .order_by(Reel.created_at.desc(), Reel.id.desc())
        .limit(8)
    ).all()

    saved = {
        "shops": db.scalar(select(func.count()).where(Save.user_id == user.id, Save.shop_id.is_not(None))) or 0,
        "reels": db.scalar(select(func.count()).where(Save.user_id == user.id, Save.reel_id.is_not(None))) or 0,
        "offers": db.scalar(select(func.count()).where(Save.user_id == user.id, Save.offer_id.is_not(None))) or 0,
    }

    return CustomerDashboard(
        categories=[
            CategoryWithCount(**CategoryOut.model_validate(c).model_dump(), shop_count=n) for c, n in cat_rows
        ],
        featured_offers=[_offer_out(o, today) for o in offers],
        # Hide the attached offer once it has expired, so customers never see an old discount.
        recent_reels=[
            r if (r.offer is None or r.offer.is_active) else r.model_copy(update={"offer": None})
            for r in (_reel_out(reel, today) for reel in reels)
        ],
        saved_counts=saved,
    )
