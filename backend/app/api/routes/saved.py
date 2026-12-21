"""Saved products and the customer's Saved lists (spec 011)."""

from datetime import date

from fastapi import APIRouter, HTTPException, Response, status
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.orm import joinedload

from app.api.deps import CustomerUser, DbSession
from app.api.routes.shops import directions_url
from app.models import CatalogItem, Category, Offer, Reel, Save, Shop, User
from app.offers.serialize import offer_out
from app.reels.serialize import customer_reels_out, reel_load_options, visible_to_customers
from app.schemas import CategoryOut, OfferOut, ReelOut, SaveState
from app.schemas.catalog import price_label

router = APIRouter(prefix="/customer", tags=["saved"])


class SavedShopRef(BaseModel):
    id: int
    name: str
    area: str | None
    address: str
    latitude: float | None
    longitude: float | None
    directions_url: str | None


class SavedShop(SavedShopRef):
    category: CategoryOut | None
    logo_url: str | None
    live_offers: int


class SavedItem(BaseModel):
    id: int
    name: str
    price_label: str
    description: str | None
    image_url: str | None
    kind: str
    shop: SavedShopRef


class SavedLists(BaseModel):
    shops: list[SavedShop]
    items: list[SavedItem]
    reels: list[ReelOut]
    offers: list[OfferOut]


def _ref(shop: Shop) -> SavedShopRef:
    return SavedShopRef(
        id=shop.id, name=shop.name, area=shop.area, address=shop.address,
        latitude=shop.latitude, longitude=shop.longitude, directions_url=directions_url(shop),
    )


def _visible_item(db: DbSession, item_id: int) -> CatalogItem:
    item = db.scalar(
        select(CatalogItem)
        .join(Shop, Shop.id == CatalogItem.shop_id)
        .join(User, User.id == Shop.owner_id)
        .where(CatalogItem.id == item_id, CatalogItem.is_visible.is_(True), User.is_active.is_(True))
    )
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    return item


@router.post("/items/{item_id}/save", response_model=SaveState)
def save_item(item_id: int, user: CustomerUser, db: DbSession, response: Response) -> SaveState:
    item = _visible_item(db, item_id)
    if db.scalar(select(Save.id).where(Save.user_id == user.id, Save.item_id == item.id)) is None:
        db.add(Save(user_id=user.id, item_id=item.id))
        db.commit()
        response.status_code = status.HTTP_201_CREATED
    return SaveState(saved=True)


@router.delete("/items/{item_id}/save", response_model=SaveState)
def unsave_item(item_id: int, user: CustomerUser, db: DbSession) -> SaveState:
    db.execute(delete(Save).where(Save.user_id == user.id, Save.item_id == item_id))
    db.commit()
    return SaveState(saved=False)


@router.get("/saved", response_model=SavedLists)
def saved_lists(user: CustomerUser, db: DbSession) -> SavedLists:
    """Everything the customer saved, newest first. Hidden items and inactive shops are left out."""
    today = date.today()
    active = select(User.id).where(User.is_active.is_(True))

    shops = db.execute(
        select(Shop).join(Save, Save.shop_id == Shop.id)
        .where(Save.user_id == user.id, Shop.owner_id.in_(active))
        .options(joinedload(Shop.category)).order_by(Save.created_at.desc(), Save.id.desc())
    ).scalars().unique().all()
    live: dict[int, int] = {}
    for offer in db.scalars(select(Offer).where(Offer.shop_id.in_([s.id for s in shops]))):
        if offer.is_active_on(today):
            live[offer.shop_id] = live.get(offer.shop_id, 0) + 1

    item_rows = db.execute(
        select(CatalogItem, Shop, Category.kind).join(Save, Save.item_id == CatalogItem.id)
        .join(Shop, Shop.id == CatalogItem.shop_id).outerjoin(Category, Category.id == Shop.category_id)
        .where(Save.user_id == user.id, CatalogItem.is_visible.is_(True), Shop.owner_id.in_(active))
        .order_by(Save.created_at.desc(), Save.id.desc())
    ).all()

    reels = db.scalars(
        visible_to_customers().join(Save, Save.reel_id == Reel.id).where(Save.user_id == user.id)
        .options(*reel_load_options()).order_by(Save.created_at.desc(), Save.id.desc())
    ).unique().all()

    offers = db.scalars(
        select(Offer).join(Save, Save.offer_id == Offer.id).join(Shop, Shop.id == Offer.shop_id)
        .where(Save.user_id == user.id, Shop.owner_id.in_(active))
        .options(joinedload(Offer.shop)).order_by(Save.created_at.desc(), Save.id.desc())
    ).unique().all()

    return SavedLists(
        shops=[
            SavedShop(**_ref(s).model_dump(), category=s.category, logo_url=s.logo_url, live_offers=live.get(s.id, 0))
            for s in shops
        ],
        items=[
            SavedItem(id=i.id, name=i.name, price_label=price_label(i.price_type, i.price), description=i.description,
                      image_url=i.image_url, kind=kind or "product", shop=_ref(shop))
            for i, shop, kind in item_rows
        ],
        reels=customer_reels_out(db, user.id, reels, today),
        offers=[offer_out(o, today) for o in offers],
    )


@router.post("/offers/{offer_id}/save", response_model=SaveState)
def save_offer(offer_id: int, user: CustomerUser, db: DbSession, response: Response) -> SaveState:
    offer = db.scalar(
        select(Offer).join(Shop, Shop.id == Offer.shop_id).join(User, User.id == Shop.owner_id)
        .where(Offer.id == offer_id, User.is_active.is_(True))
    )
    if offer is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Offer not found")
    if db.scalar(select(Save.id).where(Save.user_id == user.id, Save.offer_id == offer.id)) is None:
        db.add(Save(user_id=user.id, offer_id=offer.id))
        db.commit()
        response.status_code = status.HTTP_201_CREATED
    return SaveState(saved=True)


@router.delete("/offers/{offer_id}/save", response_model=SaveState)
def unsave_offer(offer_id: int, user: CustomerUser, db: DbSession) -> SaveState:
    db.execute(delete(Save).where(Save.user_id == user.id, Save.offer_id == offer_id))
    db.commit()
    return SaveState(saved=False)
