"""Which catalog items and offers a customer has saved (spec 011)."""

from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Save
from app.schemas import OfferOut


def saved_item_ids(db: Session, user_id: int, item_ids: list[int]) -> set[int]:
    if not item_ids:
        return set()
    return set(db.scalars(select(Save.item_id).where(Save.user_id == user_id, Save.item_id.in_(item_ids))))


def mark_saved_offers[T: Sequence[OfferOut]](db: Session, user_id: int, offers: T) -> T:
    """Fill `is_saved` on offer responses for this customer."""
    ids = [o.id for o in offers]
    saved = set(db.scalars(select(Save.offer_id).where(Save.user_id == user_id, Save.offer_id.in_(ids)))) if ids else set()
    for offer in offers:
        offer.is_saved = offer.id in saved
    return offers
