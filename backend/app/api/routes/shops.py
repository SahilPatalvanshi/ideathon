"""Customer shop discovery: nearby shops on the map, shop profile, its live offers and reels, save.

See specs/004-nearby-shops-map/contracts/nearby-shops-api.md.
"""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import joinedload

from app.api.deps import CustomerUser, DbSession
from app.api.routes.dashboards import _reel_out
from app.geo import bounding_box, haversine_m
from app.models import CatalogItem, Category, Offer, Reel, Save, Shop, User
from app.offers.serialize import offer_out
from app.offers.types import discount_percent, headline_for
from app.schemas import (
    BestOffer,
    NearbyShop,
    NearbyShopPage,
    OfferOut,
    ReelOut,
    SaveState,
    ShopOut,
    ShopProfile,
)
from app.schemas.catalog import CustomerCatalog
from app.catalog.items import item_out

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
) -> NearbyShopPage:
    located = _check_point(latitude, longitude)
    today = date.today()

    query = (
        _registered_shops()
        .where(Shop.latitude.is_not(None), Shop.longitude.is_not(None))
        .options(joinedload(Shop.category))
    )
    if category:
        query = query.join(Category, Category.id == Shop.category_id).where(Category.slug == category)
    if located:
        min_lat, max_lat, min_lng, max_lng = bounding_box(latitude, longitude, radius)  # type: ignore[arg-type]
        query = query.where(Shop.latitude.between(min_lat, max_lat), Shop.longitude.between(min_lng, max_lng))

    candidates: list[tuple[Shop, int | None]] = []
    for shop in db.scalars(query).unique():
        if located:
            distance = haversine_m(latitude, longitude, shop.latitude, shop.longitude)  # type: ignore[arg-type]
            if distance > radius:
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
            )
        )

    items.sort(key=lambda s: (s.distance_m, s.name) if located else (0, s.name.lower()))
    return NearbyShopPage(located=located, radius=radius if located else None, total=len(items), items=items)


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
        reel_count=db.scalar(select(func.count(Reel.id)).where(Reel.shop_id == shop.id)) or 0,
        is_saved=db.scalar(select(Save.id).where(Save.user_id == user.id, Save.shop_id == shop.id)) is not None,
        directions_url=directions_url(shop),
        item_count=db.scalar(
            select(func.count(CatalogItem.id)).where(CatalogItem.shop_id == shop.id, CatalogItem.is_visible)
        ) or 0,
    )


@router.get("/{shop_id}/catalog", response_model=CustomerCatalog)
def shop_catalog(shop_id: int, _: CustomerUser, db: DbSession) -> CustomerCatalog:
    """The shop's visible products or services, in the shopkeeper's order (spec 005 FR-016, FR-017)."""
    shop = _shop_or_404(db, shop_id)
    items = db.scalars(
        select(CatalogItem)
        .where(CatalogItem.shop_id == shop.id, CatalogItem.is_visible)
        .order_by(CatalogItem.position, CatalogItem.id)
    )
    kind = shop.category.kind if shop.category else "product"
    return CustomerCatalog(kind=kind, items=[item_out(i) for i in items])


@router.get("/{shop_id}/offers", response_model=list[OfferOut])
def shop_offers(shop_id: int, _: CustomerUser, db: DbSession) -> list[OfferOut]:
    shop = _shop_or_404(db, shop_id)
    today = date.today()
    offers = db.scalars(
        select(Offer).where(Offer.shop_id == shop.id, *_live(today)).options(joinedload(Offer.shop))
    ).all()
    return [offer_out(o, today) for o in sorted(offers, key=_best_key)]


@router.get("/{shop_id}/reels", response_model=list[ReelOut])
def shop_reels(shop_id: int, _: CustomerUser, db: DbSession) -> list[ReelOut]:
    shop = _shop_or_404(db, shop_id)
    today = date.today()
    reels = db.scalars(
        select(Reel)
        .where(Reel.shop_id == shop.id)
        .options(joinedload(Reel.shop), joinedload(Reel.offer).joinedload(Offer.shop))
        .order_by(Reel.created_at.desc(), Reel.id.desc())
    ).all()
    out = []
    for reel in reels:
        item = _reel_out(reel, today)
        # Customers never see an offer that isn't running today (constitution III).
        if item.offer is not None and not item.offer.is_active:
            item = item.model_copy(update={"offer": None})
        out.append(item)
    return out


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
