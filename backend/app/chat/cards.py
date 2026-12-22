"""Cards under an answer, always built from the database by id, never from the AI's words."""

from collections.abc import Iterable
from datetime import date
from typing import Any, Literal

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.geo import haversine_m
from app.models import CatalogItem, Offer, Reel, Save, Shop, User
from app.offers.serialize import offer_out
from app.reviews import ratings_for
from app.reels.serialize import visible_to_customers
from app.schemas.catalog import price_label

Kind = Literal["item", "offer", "shop", "reel"]
KINDS: tuple[Kind, ...] = ("item", "offer", "shop", "reel")
Ref = tuple[str, int]
Point = tuple[float, float]

_SAVE_COLUMNS = {"item": Save.item_id, "offer": Save.offer_id, "shop": Save.shop_id, "reel": Save.reel_id}


class ChatCard(BaseModel):
    kind: Kind
    id: int
    title: str
    label: str | None = None  # price or offer headline
    detail: str | None = None  # shop and area
    icon: str | None = None  # category icon name, shown without a picture
    image_url: str | None = None
    distance_m: int | None = None
    is_saved: bool = False
    shop_id: int
    shop_name: str
    rating: float | None = None  # of the shop, also on its products and offers
    rating_count: int = 0
    # Words the customer asked for that the shop doesn't mention, e.g. "veg": shown on the card.
    not_mentioned: list[str] = []


def _distance(shop: Shop, here: Point | None) -> int | None:
    if here is None or shop.latitude is None or shop.longitude is None:
        return None
    return round(haversine_m(*here, shop.latitude, shop.longitude))


def _join(*parts: str | None) -> str | None:
    return " · ".join(p for p in parts if p) or None


def _with_shop(model: Any):
    return joinedload(model.shop).joinedload(Shop.category)


def build_cards(db: Session, user_id: int, refs: Iterable[Ref], here: Point | None) -> dict[Ref, ChatCard]:
    """What still may be shown: visible items, live offers and reels, shops with an active owner."""
    wanted: dict[str, set[int]] = {k: set() for k in KINDS}
    for kind, ref_id in refs:
        if kind in wanted:
            wanted[kind].add(ref_id)
    today = date.today()
    active = Shop.owner_id.in_(select(User.id).where(User.is_active.is_(True)))
    saved: dict[str, set[int]] = {
        kind: set(db.scalars(select(column).where(Save.user_id == user_id, column.in_(wanted[kind]))))
        for kind, column in _SAVE_COLUMNS.items() if wanted[kind]
    }
    cards: dict[Ref, ChatCard] = {}

    def add(kind: Kind, row_id: int, shop: Shop, **fields: Any) -> None:
        cards[(kind, row_id)] = ChatCard(
            kind=kind, id=row_id, distance_m=_distance(shop, here), is_saved=row_id in saved[kind],
            icon=shop.category.icon if shop.category else None, shop_id=shop.id, shop_name=shop.name, **fields,
        )

    if wanted["item"]:
        for item in db.scalars(
            select(CatalogItem).join(CatalogItem.shop).options(_with_shop(CatalogItem))
            .where(CatalogItem.id.in_(wanted["item"]), CatalogItem.is_visible.is_(True), active)
        ):
            add("item", item.id, item.shop, title=item.name, label=price_label(item.price_type, item.price),
                detail=_join(item.shop.name, item.shop.area), image_url=item.image_url)
    if wanted["offer"]:
        for offer in db.scalars(
            select(Offer).join(Offer.shop).options(_with_shop(Offer))
            .where(Offer.id.in_(wanted["offer"]), Offer.start_date <= today, Offer.end_date >= today, active)
        ):
            out = offer_out(offer, today)
            add("offer", offer.id, offer.shop, title=out.title, label=out.headline,
                detail=_join(offer.shop.name, offer.shop.area), image_url=out.image_url)
    if wanted["shop"]:
        for shop in db.scalars(
            select(Shop).options(joinedload(Shop.category)).where(Shop.id.in_(wanted["shop"]), active)
        ):
            add("shop", shop.id, shop, title=shop.name, image_url=shop.logo_url,
                detail=_join(shop.category.name if shop.category else None, shop.area))
    if wanted["reel"]:
        for reel in db.scalars(visible_to_customers().where(Reel.id.in_(wanted["reel"])).options(_with_shop(Reel))):
            add("reel", reel.id, reel.shop, title=reel.caption or f"Reel by {reel.shop.name}",
                detail=_join(reel.shop.name, reel.shop.area),
                image_url=f"/api/reels/{reel.id}/thumbnail" if reel.thumbnail_file else None)
    ratings = ratings_for(db, list({c.shop_id for c in cards.values()}))
    return {ref: card.model_copy(update=ratings.get(card.shop_id, {})) for ref, card in cards.items()}
