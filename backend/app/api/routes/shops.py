"""Customer shop discovery: nearby shops on the map, shop profile, its live offers and reels, save.

See specs/004-nearby-shops-map/contracts/nearby-shops-api.md.
"""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import joinedload

from app.api.deps import CustomerUser, DbSession
from app.reels.serialize import customer_reels_out, reel_load_options, visible_to_customers
from app.geo import bounding_box, haversine_m
from app.models import CatalogItem, Category, Offer, Reel, Save, Shop, ShopReview, User
from app.offers.serialize import offer_out
from app.offers.types import discount_percent, headline_for
from app.schemas import (
    BestOffer,
    ItemPhoto,
    MapBounds,
    NearbyShop,
    NearbyShopPage,
    OfferOut,
    ReelOut,
    SaveState,
    ShopOut,
    ShopProfile,
)
from app.schemas.catalog import CustomerCatalog, price_label
from app.schemas.reviews import ReviewIn, ShopReviews
from app.reviews import ratings_for, shop_reviews
from app.catalog.items import item_out
from app.catalog.saves import mark_saved_offers, saved_item_ids
from app.core.cities import CITY_BOUNDS, check_city

PREVIEW_PHOTOS = 3

router = APIRouter(prefix="/customer/shops", tags=["shops"])

Latitude = Annotated[float | None, Query(ge=-90, le=90)]
Longitude = Annotated[float | None, Query(ge=-180, le=180)]


def _live(today: date):
    """An offer is live only when start_date <= today <= end_date (constitution III)."""
    return Offer.start_date <= today, Offer.end_date >= today


def _registered_shops():
    """Shops whose owner account is active: the only ones customers may see."""
    return select(Shop).join(User, User.id == Shop.owner_id).where(User.is_active.is_(True))


def _check_point(latitude: float | None, longitude: float | None) -> bool:
    if (latitude is None) != (longitude is None):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Send both latitude and longitude, or neither")
    return latitude is not None


def _best_key(offer: Offer) -> tuple:
    """Highest discount first; offers without a percentage after; then soonest end, then id."""
    pct = discount_percent(offer.offer_type, offer.details)
    return (pct is None, -(pct or 0), offer.end_date, offer.id)


def _catalog_facts(db: DbSession, shop_ids: list[int]) -> dict[int, dict]:
    """Per shop: how many visible items, the lowest price, and the first few photos."""
    if not shop_ids:
        return {}
    shown = CatalogItem.shop_id.in_(shop_ids), CatalogItem.is_visible
    priced = (CatalogItem.price_type != "on_request") & (CatalogItem.price > 0)
    facts = {
        shop_id: {
            "item_count": count,
            "price_from": None if lowest is None else price_label("from", lowest),
            "item_photos": [],
        }
        for shop_id, count, lowest in db.execute(
            select(CatalogItem.shop_id, func.count(CatalogItem.id), func.min(CatalogItem.price).filter(priced))
            .where(*shown).group_by(CatalogItem.shop_id)
        )
    }
    order = (CatalogItem.position, CatalogItem.id)
    ranked = (
        select(
            CatalogItem.shop_id, CatalogItem.id, CatalogItem.name, CatalogItem.image_url,
            func.row_number().over(partition_by=CatalogItem.shop_id, order_by=order).label("n"),
        )
        .where(*shown, CatalogItem.image_url.is_not(None), CatalogItem.image_url != "")
        .subquery()
    )
    for row in db.execute(select(ranked).where(ranked.c.n <= PREVIEW_PHOTOS).order_by(ranked.c.shop_id, ranked.c.n)):
        facts[row.shop_id]["item_photos"].append(ItemPhoto(id=row.id, name=row.name, image_url=row.image_url))
    return facts


def _shop_or_404(db: DbSession, shop_id: int) -> Shop:
    shop = db.scalar(_registered_shops().where(Shop.id == shop_id).options(joinedload(Shop.category)))
    if shop is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Shop not found")
    return shop


def directions_url(shop: Shop) -> str | None:
    """The shop's own Google Maps link, else a free directions link from its coordinates (no API key)."""
    if shop.google_maps_url:
        return shop.google_maps_url
    if shop.latitude is not None and shop.longitude is not None:
        return f"https://www.google.com/maps/dir/?api=1&destination={shop.latitude},{shop.longitude}"
    return None


@router.get("/nearby", response_model=NearbyShopPage)
def nearby_shops(
    _: CustomerUser,
    db: DbSession,
    latitude: Latitude = None,
    longitude: Longitude = None,
    radius: Annotated[int, Query(ge=100, le=50_000, description="Search radius in metres")] = 5000,
    category: Annotated[str | None, Query(max_length=60, description="Category slug")] = None,
    minimum_discount: Annotated[int | None, Query(ge=1, le=100)] = None,
    has_active_offers: bool = False,
    city: Annotated[str | None, Query(max_length=60, description="In the city: every shop inside this city")] = None,
) -> NearbyShopPage:
    located = _check_point(latitude, longitude)
    box: tuple[float, float, float, float] | None = None
    if city:
        try:
            city = check_city(city)
        except ValueError as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
        box = CITY_BOUNDS.get(city)  # type: ignore[arg-type]
    today = date.today()

    query = (
        _registered_shops()
        .where(Shop.latitude.is_not(None), Shop.longitude.is_not(None))
        .options(joinedload(Shop.category))
    )
    if category:
        query = query.join(Category, Category.id == Shop.category_id).where(Category.slug == category)
    if box:
        query = query.where(Shop.latitude.between(box[0], box[1]), Shop.longitude.between(box[2], box[3]))
    elif located:
        min_lat, max_lat, min_lng, max_lng = bounding_box(latitude, longitude, radius)  # type: ignore[arg-type]
        query = query.where(Shop.latitude.between(min_lat, max_lat), Shop.longitude.between(min_lng, max_lng))

    candidates: list[tuple[Shop, int | None]] = []
    for shop in db.scalars(query).unique():
        if located:
            distance = haversine_m(latitude, longitude, shop.latitude, shop.longitude)  # type: ignore[arg-type]
            if not box and distance > radius:
                continue
            candidates.append((shop, round(distance)))
        else:
            candidates.append((shop, None))

    live_by_shop: dict[int, list[Offer]] = {}
    if candidates:
        offers = db.scalars(
            select(Offer).where(Offer.shop_id.in_([s.id for s, _ in candidates]), *_live(today))
        )
        for offer in offers:
            live_by_shop.setdefault(offer.shop_id, []).append(offer)

    facts = _catalog_facts(db, [s.id for s, _ in candidates])
    ratings = ratings_for(db, [s.id for s, _ in candidates])
    items: list[NearbyShop] = []
    for shop, distance in candidates:
        live = sorted(live_by_shop.get(shop.id, []), key=_best_key)
        best = live[0] if live else None
        best_pct = discount_percent(best.offer_type, best.details) if best else None
        if (has_active_offers or minimum_discount) and not live:
            continue
        if minimum_discount and (best_pct is None or best_pct < minimum_discount):
            continue
        items.append(
            NearbyShop(
                id=shop.id,
                name=shop.name,
                category=shop.category,  # type: ignore[arg-type]
                address=shop.address,
                area=shop.area,
                latitude=shop.latitude,  # type: ignore[arg-type]
                longitude=shop.longitude,  # type: ignore[arg-type]
                distance_m=distance,
                logo_url=shop.logo_url,
                active_offer_count=len(live),
                max_discount=best_pct,
                best_offer=BestOffer(
                    id=best.id,
                    title=best.title,
                    headline=headline_for(best.offer_type, best.details, best.badge_text),
                    discount_percent=best_pct,
                    end_date=best.end_date,
                ) if best else None,
                **facts.get(shop.id, {}),
                **ratings.get(shop.id, {}),
            )
        )

    items.sort(key=lambda s: (s.distance_m, s.name) if located else (0, s.name.lower()))
    bounds = MapBounds(min_lat=box[0], max_lat=box[1], min_lng=box[2], max_lng=box[3]) if box else None
    return NearbyShopPage(
        located=located, radius=radius if located and not box else None, total=len(items), items=items,
        city=city if box else None, bounds=bounds,
    )


@router.get("/{shop_id}", response_model=ShopProfile)
def shop_profile(
    shop_id: int,
    user: CustomerUser,
    db: DbSession,
    latitude: Latitude = None,
    longitude: Longitude = None,
) -> ShopProfile:
    located = _check_point(latitude, longitude)
    shop = _shop_or_404(db, shop_id)
    today = date.today()

    distance = None
    if located and shop.latitude is not None and shop.longitude is not None:
        distance = round(haversine_m(latitude, longitude, shop.latitude, shop.longitude))  # type: ignore[arg-type]

    return ShopProfile(
        **ShopOut.model_validate(shop).model_dump(),
        latitude=shop.latitude,
        longitude=shop.longitude,
        distance_m=distance,
        active_offer_count=db.scalar(
            select(func.count(Offer.id)).where(Offer.shop_id == shop.id, *_live(today))
        ) or 0,
        reel_count=db.scalar(
            select(func.count(Reel.id)).where(Reel.shop_id == shop.id, Reel.status == "live")
        ) or 0,
        is_saved=db.scalar(select(Save.id).where(Save.user_id == user.id, Save.shop_id == shop.id)) is not None,
        directions_url=directions_url(shop),
        item_count=db.scalar(
            select(func.count(CatalogItem.id)).where(CatalogItem.shop_id == shop.id, CatalogItem.is_visible)
        ) or 0,
        **ratings_for(db, [shop.id]).get(shop.id, {}),
    )


@router.get("/{shop_id}/reviews", response_model=ShopReviews)
def list_reviews(shop_id: int, user: CustomerUser, db: DbSession) -> ShopReviews:
    return shop_reviews(db, _shop_or_404(db, shop_id).id, user.id)


@router.put("/{shop_id}/reviews/mine", response_model=ShopReviews)
def rate_shop(shop_id: int, data: ReviewIn, user: CustomerUser, db: DbSession) -> ShopReviews:
    """Give stars and an optional message; rating the same shop again replaces the earlier review."""
    shop = _shop_or_404(db, shop_id)
    review = insert(ShopReview).values(shop_id=shop.id, user_id=user.id, **data.model_dump())
    db.execute(review.on_conflict_do_update(
        constraint="uq_shop_review_user",
        set_={"stars": review.excluded.stars, "body": review.excluded.body, "updated_at": func.now()},
    ))
    db.commit()
    return shop_reviews(db, shop.id, user.id)


@router.delete("/{shop_id}/reviews/mine", response_model=ShopReviews)
def remove_review(shop_id: int, user: CustomerUser, db: DbSession) -> ShopReviews:
    shop = _shop_or_404(db, shop_id)
    db.execute(delete(ShopReview).where(ShopReview.shop_id == shop.id, ShopReview.user_id == user.id))
    db.commit()
    return shop_reviews(db, shop.id, user.id)


@router.get("/{shop_id}/catalog", response_model=CustomerCatalog)
def shop_catalog(shop_id: int, user: CustomerUser, db: DbSession) -> CustomerCatalog:
    """The shop's visible products or services, in the merchant's order (spec 005 FR-016, FR-017)."""
    shop = _shop_or_404(db, shop_id)
    items = db.scalars(
        select(CatalogItem)
        .where(CatalogItem.shop_id == shop.id, CatalogItem.is_visible)
        .order_by(CatalogItem.position, CatalogItem.id)
    )
    kind = shop.category.kind if shop.category else "product"
    outs = [item_out(i) for i in items]
    saved = saved_item_ids(db, user.id, [o.id for o in outs])
    for out in outs:
        out.is_saved = out.id in saved
    return CustomerCatalog(kind=kind, items=outs)


@router.get("/{shop_id}/offers", response_model=list[OfferOut])
def shop_offers(shop_id: int, user: CustomerUser, db: DbSession) -> list[OfferOut]:
    shop = _shop_or_404(db, shop_id)
    today = date.today()
    offers = db.scalars(
        select(Offer).where(Offer.shop_id == shop.id, *_live(today)).options(joinedload(Offer.shop))
    ).all()
    return mark_saved_offers(db, user.id, [offer_out(o, today) for o in sorted(offers, key=_best_key)])


@router.get("/{shop_id}/reels", response_model=list[ReelOut])
def shop_reels(shop_id: int, user: CustomerUser, db: DbSession) -> list[ReelOut]:
    """The shop's live reels, newest first; ended offers are dropped (spec 006, constitution III)."""
    shop = _shop_or_404(db, shop_id)
    reels = db.scalars(
        visible_to_customers()
        .where(Reel.shop_id == shop.id)
        .options(*reel_load_options())
        .order_by(Reel.created_at.desc(), Reel.id.desc())
    ).unique().all()
    return customer_reels_out(db, user.id, reels, date.today())


@router.post("/{shop_id}/save", response_model=SaveState)
def save_shop(shop_id: int, user: CustomerUser, db: DbSession, response: Response) -> SaveState:
    shop = _shop_or_404(db, shop_id)
    exists = db.scalar(select(Save.id).where(Save.user_id == user.id, Save.shop_id == shop.id))
    if exists is None:
        db.add(Save(user_id=user.id, shop_id=shop.id))
        db.commit()
        response.status_code = status.HTTP_201_CREATED
    return SaveState(saved=True)


@router.delete("/{shop_id}/save", response_model=SaveState)
def unsave_shop(shop_id: int, user: CustomerUser, db: DbSession) -> SaveState:
    shop = _shop_or_404(db, shop_id)
    db.execute(delete(Save).where(Save.user_id == user.id, Save.shop_id == shop.id))
    db.commit()
    return SaveState(saved=False)
