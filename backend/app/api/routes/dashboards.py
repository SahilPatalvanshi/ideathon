"""Read-only dashboard data for merchants and customers, plus public categories."""

from datetime import date

from fastapi import APIRouter
from sqlalchemy import func, select
from sqlalchemy.orm import joinedload, selectinload

from app.catalog.categories import BY_SLUG as CATEGORY_INFO
from app.catalog.saves import mark_saved_offers
from app.api.deps import CustomerUser, DbSession, MerchantUser
from app.models import Category, Offer, Reel, Save, Shop
from app.offers.serialize import offer_out as _offer_out
from app.offers.serialize import with_counts
from app.offers.views import totals as view_totals
from app.reels.serialize import customer_reels_out, owner_reels_out, reel_load_options, visible_to_customers
from app.reviews import ratings_for
from app.schemas import (
    CategoryOut,
    OfferIdeaOut,
    CategoryWithCount,
    CustomerDashboard,
    MerchantDashboard,
    ShopOut,
)

router = APIRouter(tags=["dashboards"])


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


@router.get("/merchant/dashboard", response_model=MerchantDashboard)
def merchant_dashboard(user: MerchantUser, db: DbSession) -> MerchantDashboard:
    today = date.today()
    shop = db.scalar(
        select(Shop)
        .where(Shop.owner_id == user.id)
        .options(
            joinedload(Shop.category),
            selectinload(Shop.offers).joinedload(Offer.shop),
        )
    )
    if shop is None:
        zeros = dict.fromkeys(
            ["reels", "views", "likes", "reel_saves", "reel_comments", "reel_shares", "shop_saves",
             "active_offers", "expired_offers", "offer_views", "offer_viewers"],
            0,
        )
        return MerchantDashboard(shop=None, totals=zeros, reels=[], offers=[])

    reels = db.scalars(
        select(Reel).where(Reel.shop_id == shop.id).options(*reel_load_options())
        .order_by(Reel.created_at.desc(), Reel.id.desc())
    ).unique().all()
    reel_outs = owner_reels_out(db, reels, today)

    offer_views, offer_viewers = view_totals(db, shop.id)
    status_order = {"live": 0, "scheduled": 1, "ended": 2}
    offers = sorted(shop.offers, key=lambda o: (status_order[o.status_on(today)], o.end_date))
    active = sum(o.is_active_on(today) for o in shop.offers)

    return MerchantDashboard(
        **ratings_for(db, [shop.id]).get(shop.id, {}),
        shop=ShopOut.model_validate(shop),
        totals={
            "reels": len(reels),
            "views": sum(r.views for r in reels),
            "likes": sum(r.likes for r in reels),
            "reel_saves": sum(r.saves for r in reel_outs),
            "reel_comments": sum(r.comments for r in reel_outs),
            "reel_shares": sum(r.shares for r in reel_outs),
            "shop_saves": db.scalar(select(func.count(Save.id)).where(Save.shop_id == shop.id)) or 0,
            "active_offers": active,
            "expired_offers": sum(o.end_date < today for o in shop.offers),
            "offer_views": offer_views,
            "offer_viewers": offer_viewers,
        },
        reels=reel_outs,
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
        visible_to_customers().options(*reel_load_options())
        .order_by(Reel.created_at.desc(), Reel.id.desc())
        .limit(8)
    ).unique().all()

    saved = {
        "shops": db.scalar(select(func.count()).where(Save.user_id == user.id, Save.shop_id.is_not(None))) or 0,
        "reels": db.scalar(select(func.count()).where(Save.user_id == user.id, Save.reel_id.is_not(None))) or 0,
        "offers": db.scalar(select(func.count()).where(Save.user_id == user.id, Save.offer_id.is_not(None))) or 0,
    }

    return CustomerDashboard(
        categories=[
            CategoryWithCount(**CategoryOut.model_validate(c).model_dump(), shop_count=n) for c, n in cat_rows
        ],
        featured_offers=mark_saved_offers(db, user.id, [_offer_out(o, today) for o in offers]),
        # Live reels only; an attached offer is dropped once it has ended (constitution III).
        recent_reels=customer_reels_out(db, user.id, reels, today),
        saved_counts=saved,
    )
