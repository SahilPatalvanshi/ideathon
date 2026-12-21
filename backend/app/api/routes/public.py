"""Public, login-free numbers for the landing page (spec 009 FR-004). Counts only, no user data."""

from datetime import date

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import distinct, func, select

from app.api.deps import DbSession
from app.models import CatalogItem, Offer, Shop, User

router = APIRouter(prefix="/public", tags=["public"])


class PlatformStats(BaseModel):
    shops: int
    items: int
    live_offers: int
    areas: int


@router.get("/stats", response_model=PlatformStats)
def platform_stats(db: DbSession) -> PlatformStats:
    today = date.today()
    live_shop = select(Shop.id).join(User, User.id == Shop.owner_id).where(User.is_active.is_(True))
    shop_ids = live_shop
    shops = db.scalar(select(func.count()).select_from(live_shop.subquery())) or 0
    items = db.scalar(
        select(func.count(CatalogItem.id)).where(CatalogItem.shop_id.in_(shop_ids), CatalogItem.is_visible.is_(True))
    ) or 0
    offers = db.scalar(
        select(func.count(Offer.id)).where(
            Offer.shop_id.in_(shop_ids), Offer.start_date <= today, Offer.end_date >= today
        )
    ) or 0
    areas = db.scalar(
        select(func.count(distinct(func.lower(func.trim(Shop.area))))).where(
            Shop.id.in_(shop_ids), func.coalesce(func.trim(Shop.area), "") != ""
        )
    ) or 0
    return PlatformStats(shops=shops, items=items, live_offers=offers, areas=areas)
