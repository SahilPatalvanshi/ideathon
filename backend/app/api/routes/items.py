"""The customer's product page: one product or service and the shop that sells it (spec 012)."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import contains_eager

from app.api.deps import CustomerUser, DbSession
from app.catalog.saves import saved_item_ids
from app.geo import haversine_m
from app.models import CatalogItem, Shop, User
from app.schemas import CategoryOut
from app.schemas.catalog import DetailRow, ItemDetail, ItemShop, mrp_info, photos_of, price_label

router = APIRouter(prefix="/customer/items", tags=["items"])


@router.get("/{item_id}", response_model=ItemDetail)
def item_detail(
    item_id: int,
    user: CustomerUser,
    db: DbSession,
    latitude: Annotated[float | None, Query(ge=-90, le=90)] = None,
    longitude: Annotated[float | None, Query(ge=-180, le=180)] = None,
) -> ItemDetail:
    if (latitude is None) != (longitude is None):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Send latitude and longitude together")
    item = db.scalar(
        select(CatalogItem)
        .join(CatalogItem.shop)
        .join(User, User.id == Shop.owner_id)
        .where(CatalogItem.id == item_id, CatalogItem.is_visible.is_(True), User.is_active.is_(True))
        .options(contains_eager(CatalogItem.shop).joinedload(Shop.category))
    )
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")

    shop = item.shop
    distance = None
    if latitude is not None and longitude is not None and shop.latitude is not None and shop.longitude is not None:
        distance = round(haversine_m(latitude, longitude, shop.latitude, shop.longitude))
    mrp_label, discount = mrp_info(item.price_type, item.price, item.mrp)
    return ItemDetail(
        id=item.id,
        name=item.name,
        price_label=price_label(item.price_type, item.price),
        mrp_label=mrp_label,
        discount_percent=discount,
        description=item.description,
        image_url=item.image_url,
        image_urls=photos_of(item.image_url, item.image_urls),
        video_urls=item.video_urls or [],
        kind=shop.category.kind if shop.category else "product",
        details=[DetailRow.model_validate(row) for row in item.details or []],
        is_saved=item.id in saved_item_ids(db, user.id, [item.id]),
        shop=ItemShop(
            id=shop.id,
            name=shop.name,
            area=shop.area,
            category=CategoryOut.model_validate(shop.category) if shop.category else None,
            logo_url=shop.logo_url,
            distance_m=distance,
        ),
    )
