"""Audience insights with charts (spec 010): a shopkeeper's own shop, and the whole platform for admins."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select

from app.api.deps import AdminUser, DbSession, ShopkeeperUser
from app.insights import PlatformInsights, ShopInsights, platform_insights, shop_insights
from app.models import Shop

router = APIRouter(tags=["insights"])

RANGES = (7, 30, 90)


def _days(days: Annotated[int, Query(description="How many days back, today included: 7, 30 or 90")] = 30) -> int:
    if days not in RANGES:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Choose 7, 30 or 90 days")
    return days


Days = Annotated[int, Depends(_days)]


@router.get("/shopkeeper/insights", response_model=ShopInsights)
def my_shop_insights(user: ShopkeeperUser, db: DbSession, days: Days) -> ShopInsights:
    shop_id = db.scalar(select(Shop.id).where(Shop.owner_id == user.id))
    if shop_id is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Set up your shop first")
    return shop_insights(db, shop_id, days)


@router.get("/admin/insights", response_model=PlatformInsights)
def admin_insights(_admin: AdminUser, db: DbSession, days: Days) -> PlatformInsights:
    return platform_insights(db, days)
