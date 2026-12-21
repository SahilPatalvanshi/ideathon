"""Which catalog items a customer has saved (spec 017)."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Save


def saved_item_ids(db: Session, user_id: int, item_ids: list[int]) -> set[int]:
    if not item_ids:
        return set()
    return set(db.scalars(select(Save.item_id).where(Save.user_id == user_id, Save.item_id.in_(item_ids))))
