"""Customer search for products and services at nearby shops (spec 014, contracts/api.md).

Matches names, descriptions and the multilingual tags with typos allowed (app/catalog/search.py).
Only visible items of shops whose owner is active are shown. Ordered by match, then distance.
A location only sorts the results (nearest first); it never hides a match, unless the caller asks
for a radius. Hiding far shops made a tagged item "disappear" for customers more than 10 km away.
"""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select

from app.api.deps import CustomerUser, DbSession
from app.catalog.saves import saved_item_ids
from app.catalog.search import match
from app.geo import bounding_box, haversine_m
from app.models import CatalogItem, Category, Shop, User
from app.schemas.catalog import ItemSearchPage, ItemSearchResult, SearchShop, price_label

router = APIRouter(prefix="/customer/search", tags=["search"])

MAX_RESULTS = 30
CANDIDATES = 300  # best matches looked at before distance ordering


@router.get("/items", response_model=ItemSearchPage)
def search_items(
    user: CustomerUser,
    db: DbSession,
    q: Annotated[str, Query(min_length=2, max_length=60, description="What to find, in any language")],
    latitude: Annotated[float | None, Query(ge=-90, le=90)] = None,
    longitude: Annotated[float | None, Query(ge=-180, le=180)] = None,
    radius: Annotated[int | None, Query(ge=500, le=50_000, description="Optional: only shops this close (metres)")] = None,
) -> ItemSearchPage:
    if (latitude is None) != (longitude is None):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Send latitude and longitude together")
    if len(q.strip()) < 2:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Type at least 2 letters")
    located = latitude is not None and longitude is not None

    where, score = match(q)
    query = (
        select(CatalogItem, Shop, Category.kind, score.label("score"))
        .join(Shop, Shop.id == CatalogItem.shop_id)
        .join(User, User.id == Shop.owner_id)
        .outerjoin(Category, Category.id == Shop.category_id)
        .where(where, CatalogItem.is_visible.is_(True), User.is_active.is_(True))
    )
    if located and radius:
        min_lat, max_lat, min_lng, max_lng = bounding_box(latitude, longitude, radius)  # type: ignore[arg-type]
        query = query.where(Shop.latitude.between(min_lat, max_lat), Shop.longitude.between(min_lng, max_lng))
    query = query.order_by(score.desc(), CatalogItem.id).limit(CANDIDATES)

    found: list[tuple[float, int | None, ItemSearchResult]] = []
    for item, shop, kind, item_score in db.execute(query):
        distance: int | None = None
        if located and shop.latitude is not None and shop.longitude is not None:
            distance = round(haversine_m(latitude, longitude, shop.latitude, shop.longitude))  # type: ignore[arg-type]
            if radius and distance > radius:
                continue
        found.append((
            round(float(item_score), 1),
            distance,
            ItemSearchResult(
                id=item.id,
                name=item.name,
                price_label=price_label(item.price_type, item.price),
                description=item.description,
                image_url=item.image_url,
                kind=kind or "product",
                shop=SearchShop(id=shop.id, name=shop.name, area=shop.area),
                distance_m=distance,
            ),
        ))

    # Better match first; among equally good matches, the nearer shop first.
    found.sort(key=lambda f: (-f[0], f[1] if f[1] is not None else 10**9, f[2].name.lower()))
    items = [r for _, _, r in found[:MAX_RESULTS]]
    saved = saved_item_ids(db, user.id, [i.id for i in items])
    for i in items:
        i.is_saved = i.id in saved
    return ItemSearchPage(query=q.strip(), located=located, total=len(items), items=items)
