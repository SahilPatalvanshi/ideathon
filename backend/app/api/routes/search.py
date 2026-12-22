"""Customer search for products, services and offers at nearby shops (specs 008 and 013).

Products match by name, description and their multilingual tags, offers by their own words, both with
typos allowed (app/catalog/search.py). Only visible items and live offers of shops whose owner is
active are shown. Ordered by match, then distance, unless another sort is asked for.
A location only sorts the results (nearest first); it never hides a match, unless the caller asks
for a radius. Hiding far shops made a tagged item "disappear" for customers more than 10 km away.
"""

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import Select, literal, select, true
from sqlalchemy.orm import Session, contains_eager

from app.api.deps import CustomerUser, DbSession
from app.api.routes.offers import parse_types
from app.catalog.saves import mark_saved_offers, saved_item_ids
from app.catalog.search import has_every_word, match, offer_match
from app.geo import bounding_box, haversine_m
from app.models import CatalogItem, Category, Offer, Shop, User
from app.offers.serialize import offer_out
from app.offers.types import OfferType
from app.reviews import rating_order, ratings_for
from app.schemas.catalog import (
    ItemSearchPage,
    ItemSearchResult,
    OfferSearchPage,
    OfferSearchResult,
    SearchShop,
    price_label,
)

router = APIRouter(prefix="/customer/search", tags=["search"])

MAX_RESULTS = 100
CANDIDATES = 300  # best matches looked at before distance ordering
FAR = 10**9  # sorts shops without a known distance last

SearchText = Annotated[str, Query(min_length=2, max_length=60, description="What to find, in any language")]
Latitude = Annotated[float | None, Query(ge=-90, le=90)]
Longitude = Annotated[float | None, Query(ge=-180, le=180)]
Radius = Annotated[int | None, Query(ge=500, le=50_000, description="Optional: only shops this close (metres)")]
CategorySlug = Annotated[str | None, Query(max_length=60, description="Category slug")]
Price = Annotated[float | None, Query(ge=0, le=10_000_000)]


def _check(q: str, latitude: float | None, longitude: float | None) -> bool:
    """Validate the shared parameters; True when a location was sent."""
    if (latitude is None) != (longitude is None):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Send latitude and longitude together")
    if len(q.strip()) < 2:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Type at least 2 letters")
    return latitude is not None


def _narrow(
    query: Select, latitude: float | None, longitude: float | None, radius: int | None, category: str | None
) -> Select:
    """Category, and a cheap box around the radius (the exact distance is checked per row)."""
    if category:
        query = query.where(Category.slug == category)
    if latitude is not None and longitude is not None and radius:
        min_lat, max_lat, min_lng, max_lng = bounding_box(latitude, longitude, radius)
        query = query.where(Shop.latitude.between(min_lat, max_lat), Shop.longitude.between(min_lng, max_lng))
    return query


def _distance(shop: Shop, latitude: float | None, longitude: float | None) -> int | None:
    if latitude is None or longitude is None or shop.latitude is None or shop.longitude is None:
        return None
    return round(haversine_m(latitude, longitude, shop.latitude, shop.longitude))


def _near(distance: int | None) -> int:
    return FAR if distance is None else distance


@router.get("/items", response_model=ItemSearchPage)
def search_items(
    user: CustomerUser,
    db: DbSession,
    q: SearchText,
    latitude: Latitude = None,
    longitude: Longitude = None,
    radius: Radius = None,
    category: CategorySlug = None,
    min_price: Price = None,
    max_price: Price = None,
    sort: Literal["match", "distance", "price_low", "price_high", "rating"] = "match",
    exact: Annotated[bool, Query(description="Only items with every word of the search, when there are any")] = False,
) -> ItemSearchPage:
    located = _check(q, latitude, longitude)
    if min_price is not None and max_price is not None and min_price > max_price:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "The lowest price can't be more than the highest")

    where, score = match(q)
    query = (
        select(CatalogItem, Shop, Category.kind, score.label("score"))
        .join(Shop, Shop.id == CatalogItem.shop_id)
        .join(User, User.id == Shop.owner_id)
        .outerjoin(Category, Category.id == Shop.category_id)
        .where(where, CatalogItem.is_visible.is_(True), User.is_active.is_(True))
    )
    query = _narrow(query, latitude, longitude, radius, category)
    if min_price is not None or max_price is not None:
        query = query.where(CatalogItem.price_type != "on_request")
    if min_price is not None:
        query = query.where(CatalogItem.price >= min_price)
    if max_price is not None:
        query = query.where(CatalogItem.price <= max_price)
    query = query.order_by(score.desc(), CatalogItem.id).limit(CANDIDATES)

    found: list[tuple[tuple, ItemSearchResult]] = []
    rows = [
        (*row, distance) for row in db.execute(query)
        if (distance := _distance(row[1], latitude, longitude)) is None or not radius or distance <= radius
    ]
    if exact:
        full = [r for r in rows if has_every_word(q, r[0].search_text)]
        exact, rows = bool(full), full or rows
    ratings = ratings_for(db, list({r[1].id for r in rows}))
    for item, shop, kind, item_score, distance in rows:
        rating = ratings.get(shop.id, {"rating": None, "rating_count": 0})
        # Better match first; among equally good matches, the nearer shop first.
        key: tuple = (-round(float(item_score), 1), _near(distance), item.name.lower())
        if sort == "distance":
            key = (_near(distance), *key)
        elif sort in ("price_low", "price_high"):
            price = None if item.price_type == "on_request" else item.price
            key = (price is None, (price or 0) * (1 if sort == "price_low" else -1), *key)
        elif sort == "rating":
            key = (*rating_order(rating["rating"], rating["rating_count"]), *key)
        found.append((
            key,
            ItemSearchResult(
                id=item.id,
                name=item.name,
                price_label=price_label(item.price_type, item.price),
                description=item.description,
                image_url=item.image_url,
                kind=kind or "product",
                shop=SearchShop(id=shop.id, name=shop.name, area=shop.area),
                distance_m=distance,
                shop_rating=rating["rating"],
                shop_rating_count=rating["rating_count"],
            ),
        ))

    found.sort(key=lambda f: f[0])
    items = [r for _, r in found[:MAX_RESULTS]]
    saved = saved_item_ids(db, user.id, [i.id for i in items])
    for i in items:
        i.is_saved = i.id in saved
    return ItemSearchPage(query=q.strip(), located=located, exact=exact, total=len(found), items=items)


@router.get("/offers", response_model=OfferSearchPage)
def search_offers(
    user: CustomerUser,
    db: DbSession,
    q: SearchText,
    latitude: Latitude = None,
    longitude: Longitude = None,
    radius: Radius = None,
    category: CategorySlug = None,
    types: Annotated[str | None, Query(description="Comma-separated offer type keys", max_length=400)] = None,
    minimum_discount: Annotated[int | None, Query(ge=1, le=100)] = None,
    sort: Literal["match", "distance", "discount", "ending"] = "match",
) -> OfferSearchPage:
    located = _check(q, latitude, longitude)
    wanted = parse_types(types)
    page = find_offers(db, q, latitude, longitude, radius, category, wanted, minimum_discount, sort, located)
    mark_saved_offers(db, user.id, page.items)
    return page


def find_offers(
    db: Session, q: str | None, latitude: float | None, longitude: float | None, radius: int | None,
    category: str | None, wanted: list[OfferType], minimum_discount: int | None, sort: str, located: bool,
) -> OfferSearchPage:
    """Live offers of active shops that match; every one of them when `q` is None (the chat assistant, spec 014)."""
    today = date.today()

    where, score = offer_match(q) if q else (true(), literal(0.0))
    query = (
        select(Offer, score.label("score"))
        .join(Offer.shop)
        .join(User, User.id == Shop.owner_id)
        .outerjoin(Category, Category.id == Shop.category_id)
        .where(where, Offer.start_date <= today, Offer.end_date >= today, User.is_active.is_(True))
        .options(contains_eager(Offer.shop))
    )
    query = _narrow(query, latitude, longitude, radius, category)
    query = query.order_by(score.desc(), Offer.id).limit(CANDIDATES)

    counts = dict.fromkeys(OfferType, 0)
    found: list[tuple[tuple, OfferSearchResult]] = []
    for offer, offer_score in db.execute(query):
        distance = _distance(offer.shop, latitude, longitude)
        if radius and distance is not None and distance > radius:
            continue
        out = offer_out(offer, today)
        discount = out.discount_percent
        if minimum_discount and (discount is None or discount < minimum_discount):
            continue
        counts[offer.offer_type] += 1
        if wanted and offer.offer_type not in wanted:
            continue
        key: tuple = (-round(float(offer_score), 1), _near(distance), offer.end_date, offer.id)
        if sort == "distance":
            key = (_near(distance), *key)
        elif sort == "discount":
            key = (discount is None, -(discount or 0), *key)
        elif sort == "ending":
            key = (offer.end_date, *key)
        found.append((key, OfferSearchResult(**out.model_dump(), distance_m=distance)))

    found.sort(key=lambda f: f[0])
    return OfferSearchPage(
        query=(q or "").strip(), located=located, total=len(found), counts=counts, items=[r for _, r in found[:MAX_RESULTS]]
    )
